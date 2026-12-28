import crypto from 'crypto';
import Razorpay from 'razorpay';
import { supabase, cors, getUser, ensureSettings } from '../server/supabaseApi.js';
import {
    getDynamicBillingConfig,
    getProIntroEligibility,
    isValidRazorpayPlanId,
    resolveGeoPricing,
} from '../server/billingConfig.js';
import {
    cancelDodoSubscription,
    createDodoCheckoutSession,
    fetchDodoCheckoutSession,
    verifyDodoWebhookSignature,
} from '../server/dodoApi.js';
import { recordReferralCommission, reverseReferralCommission } from '../server/referrals.js';

// Referral bookkeeping must never block or fail a payment activation/webhook ack.
async function safeReferral(task, label) {
    try {
        await task();
    } catch (error) {
        console.error(`[billing] referral ${label} failed:`, error?.message || error);
    }
}

async function userIdForSubscription(column, subscriptionId) {
    if (!subscriptionId) return null;
    const { data } = await supabase.from('user_settings').select('user_id').eq(column, subscriptionId).maybeSingle();
    return data?.user_id || null;
}

export const config = {
    api: { bodyParser: false },
};

function fallbackSettings(userId) {
    return {
        user_id: userId,
        bot_enabled: false,
        instagram_account_id: null,
        instagram_handle: null,
        page_access_token: null,

        // Billing-safe defaults
        subscription_plan: 'starter',
        subscription_status: 'inactive',
        current_period_start: null,
        current_period_end: null,
        razorpay_customer_id: null,
        razorpay_subscription_id: null,
        razorpay_payment_id: null,
        dm_limit: 1000,
        has_used_pro_intro_offer: false,
        pro_intro_started_at: null,
    };
}

async function getSafeSettings(userId) {
    try {
        const settings = await ensureSettings(userId);

        if (!settings) {
            console.warn('[api/billing] user_settings missing. Using fallback defaults for user:', userId);
            return fallbackSettings(userId);
        }

        return {
            ...fallbackSettings(userId),
            ...settings,
        };
    } catch (error) {
        console.warn('[api/billing] ensureSettings failed. Using fallback defaults:', error?.message || error);
        return fallbackSettings(userId);
    }
}

async function getRawBody(req) {
    if (Buffer.isBuffer(req.body)) return req.body;
    if (typeof req.body === 'string') return Buffer.from(req.body);
    if (req.body && typeof req.body === 'object') return Buffer.from(JSON.stringify(req.body));

    return new Promise((resolve, reject) => {
        const chunks = [];
        req.on('data', (chunk) => chunks.push(chunk));
        req.on('end', () => resolve(Buffer.concat(chunks)));
        req.on('error', reject);
    });
}

async function getJsonBody(req) {
    if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
    const rawBody = await getRawBody(req);
    if (!rawBody.length) return {};
    return JSON.parse(rawBody.toString());
}

function verifySignature(rawBody, signature, secret) {
    if (!secret) return false;
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    const expectedBuffer = Buffer.from(expected);
    const signatureBuffer = Buffer.from(signature || '');
    return expectedBuffer.length === signatureBuffer.length && crypto.timingSafeEqual(expectedBuffer, signatureBuffer);
}

async function updateCheckoutReference(userId, referenceId, gateway = 'razorpay') {
    const updates = {
        subscription_plan: 'starter',
        subscription_status: 'payment_pending',
        updated_at: new Date().toISOString(),
    };
    if (gateway === 'razorpay' && referenceId) {
        updates.razorpay_subscription_id = referenceId;
    }

    const withGateway = { ...updates, payment_gateway: gateway };
    let { error } = await supabase.from('user_settings').update(withGateway).eq('user_id', userId);
    if (error && /payment_gateway/i.test(error.message)) {
        ({ error } = await supabase.from('user_settings').update(updates).eq('user_id', userId));
    }

    if (error) throw new Error(`Unable to store checkout reference: ${error.message}`);

    if (gateway === 'dodo' && referenceId) {
        const { data: { user } } = await supabase.auth.admin.getUserById(userId);
        if (user) {
            await supabase.auth.admin.updateUserById(userId, {
                app_metadata: {
                    ...(user.app_metadata || {}),
                    payment_gateway: 'dodo',
                    dodo_checkout_session_id: referenceId,
                },
            });
        }
    }
}

// Razorpay sends unix seconds; Dodo sends ISO-8601 strings. An unparseable value must
// not throw (new Date(NaN).toISOString() raises RangeError and would abort activation).
export function parsePeriodEnd(raw) {
    if (raw === null || raw === undefined || raw === '') return null;
    const numeric = Number(raw);
    const date = Number.isFinite(numeric) ? new Date(numeric * 1000) : new Date(String(raw));
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export async function markPaymentSuccess(
    userId,
    entity = {},
    { introApplied = false, subscriptionId = null, paymentId = null, gateway = 'razorpay' } = {}
) {
    if (!userId) return;

    const now = new Date().toISOString();
    const currentPeriodEnd = parsePeriodEnd(entity.current_end || entity.current_period_end || entity.next_billing_date);

    const updates = {
        subscription_plan: 'pro',
        subscription_status: 'active',
        current_period_start: now,
        current_period_end: currentPeriodEnd,
        dm_limit: 20000,
        updated_at: now,
    };

    if (gateway === 'razorpay') {
        updates.razorpay_customer_id = entity.customer_id || entity.customer || null;
        updates.razorpay_subscription_id = subscriptionId || entity.subscription_id || entity.id || null;
        updates.razorpay_payment_id = paymentId || entity.payment_id || null;
    }

    if (introApplied) {
        updates.has_used_pro_intro_offer = true;
        updates.pro_intro_started_at = now;
    }

    const gatewayExtras = gateway === 'dodo'
        ? {
            payment_gateway: 'dodo',
            dodo_customer_id: entity.customer?.customer_id || entity.customer_id || null,
            dodo_subscription_id: subscriptionId || entity.subscription_id || null,
        }
        : { payment_gateway: 'razorpay' };

    let { error } = await supabase.from('user_settings').update({ ...updates, ...gatewayExtras }).eq('user_id', userId);
    if (error && /(payment_gateway|dodo_)/i.test(error.message)) {
        ({ error } = await supabase.from('user_settings').update(updates).eq('user_id', userId));
    }

    if (error) throw new Error(`Unable to activate Pro settings: ${error.message}`);

    const { data: { user } } = await supabase.auth.admin.getUserById(userId);

    if (user) {
        const { error: authError } = await supabase.auth.admin.updateUserById(userId, {
            app_metadata: {
                ...(user.app_metadata || {}),
                plan: 'pro',
                subscription_status: 'active',
                dm_limit: 20000,
                payment_gateway: gateway,
                ...(gateway === 'razorpay'
                    ? {
                        razorpay_subscription_id: updates.razorpay_subscription_id,
                        razorpay_payment_id: updates.razorpay_payment_id,
                    }
                    : {
                        dodo_customer_id: gatewayExtras.dodo_customer_id,
                        dodo_subscription_id: gatewayExtras.dodo_subscription_id,
                    }),
                ...(introApplied ? { has_used_pro_intro_offer: true, pro_intro_started_at: now } : {}),
                current_period_start: now,
                current_period_end: currentPeriodEnd,
            },
        });
        if (authError) throw new Error(`Unable to activate Pro user metadata: ${authError.message}`);
    }
}

export async function markPaymentNotCompleted(userId, status = 'payment_failed') {
    if (!userId) return;

    const safeStatus = ['payment_failed', 'cancelled', 'expired', 'inactive'].includes(status) ? status : 'payment_failed';

    const updates = {
        subscription_plan: 'starter',
        subscription_status: safeStatus,
        updated_at: new Date().toISOString(),
    };

    const { error } = await supabase.from('user_settings').update(updates).eq('user_id', userId);

    if (error) console.warn('[billing] Unable to mark payment incomplete:', error.message);

    const { data: { user } } = await supabase.auth.admin.getUserById(userId);

    if (user) {
        await supabase.auth.admin.updateUserById(userId, {
            app_metadata: {
                ...(user.app_metadata || {}),
                plan: 'starter',
                subscription_status: safeStatus,
            },
        });
    }
}

async function pricingHandler(req, res) {
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

    const geo = resolveGeoPricing(req, req.query.currency);
    const configData = await getDynamicBillingConfig(geo.currency, supabase);
    const user = await getUser(req);
    let eligibility = {
        eligible: false,
        reason: `Sign in to start Pro for ${configData.symbol}${configData.plans.pro.introOffer.amount}`,
        isPro: false,
        hasUsedIntroOffer: false,
        status: 'inactive',
        isPaymentPending: false,
        currentPeriodEnd: null,
        proIntroStartedAt: null,
    };

    if (user) {
        const settings = await getSafeSettings(user.id);
        eligibility = getProIntroEligibility(user, settings);
    } else {
        res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    }

    const introConfigured = geo.gateway === 'dodo'
        ? Boolean(configData.dodo.proIntroDiscountCode)
        : Boolean(configData.razorpay.proFirstMonthOfferId);

    return res.json({
        country: geo.country,
        currency: configData.currency,
        symbol: configData.symbol,
        gateway: geo.gateway,
        plans: configData.plans,
        proIntroOffer: {
            ...configData.plans.pro.introOffer,
            configured: introConfigured,
            eligible: eligibility.eligible && introConfigured,
            reason: !introConfigured && eligibility.eligible
                ? 'First-month offer is not configured; standard pricing applies.'
                : eligibility.reason,
            hasUsedIntroOffer: eligibility.hasUsedIntroOffer,
            isPro: eligibility.isPro,
            subscriptionStatus: eligibility.status,
            isPaymentPending: eligibility.isPaymentPending,
            currentPeriodEnd: eligibility.currentPeriodEnd || null,
            proIntroStartedAt: eligibility.proIntroStartedAt || null,
        },
    });
}

function getAppOrigin(req) {
    const configured = process.env.APP_URL || process.env.FRONTEND_URL;
    if (configured) return configured.replace(/\/+$/, '');
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    const proto = req.headers['x-forwarded-proto'] || 'https';
    return host ? `${proto}://${host}` : 'https://dm-gennie-in.vercel.app';
}

async function checkoutHandler(req, res) {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    const body = await getJsonBody(req).catch(() => ({}));
    const user = await getUser(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const geo = resolveGeoPricing(req, body.currency || req.query.currency);
    const configData = await getDynamicBillingConfig(geo.currency, supabase);
    const billingCycle = body.billingCycle === 'yearly' || body.billingCycle === 'annual' ? 'annual' : 'monthly';
    const settings = await getSafeSettings(user.id);
    const eligibility = getProIntroEligibility(user, settings);
    // Starting a checkout rewrites the plan to starter/payment_pending, so an active Pro
    // subscriber who re-opened checkout would lose Pro before paying anything.
    if (eligibility.isPro) {
        return res.status(409).json({
            error: 'Already subscribed',
            message: 'You already have an active Pro subscription.',
        });
    }
    const applyIntroOffer = !eligibility.hasUsedIntroOffer && billingCycle === 'monthly';

    // Non-Indian users (USD) -> Dodo Payments Checkout
    if (geo.gateway === 'dodo') {
        const productId = billingCycle === 'annual' && configData.dodo.proAnnualProductId
            ? configData.dodo.proAnnualProductId
            : configData.dodo.proMonthlyProductId;

        if (!configData.dodo.apiKey || !productId) {
            return res.status(501).json({
                error: 'Checkout setup required',
                message: 'Dodo Payments USD product is not configured yet.',
                setupRequired: true,
                gateway: 'dodo',
                pricing: configData.plans.pro,
            });
        }

        try {
            const origin = getAppOrigin(req);
            const discountCode = applyIntroOffer ? configData.dodo.proIntroDiscountCode : '';
            const session = await createDodoCheckoutSession({
                apiKey: configData.dodo.apiKey,
                environment: configData.dodo.environment,
                productId,
                userId: user.id,
                email: user.email || '',
                name: user.user_metadata?.full_name || '',
                billingCycle,
                discountCode,
                returnUrl: `${origin}/dashboard?checkout=success&gateway=dodo&session_id={CHECKOUT_SESSION_ID}`,
            });

            await updateCheckoutReference(user.id, session.session_id, 'dodo');

            return res.json({
                gateway: 'dodo',
                checkoutUrl: session.checkout_url,
                sessionId: session.session_id,
                introOfferApplied: Boolean(discountCode),
                pricing: configData.plans.pro,
            });
        } catch (error) {
            console.error('[billing] Dodo checkout failed:', error?.message || error);
            return res.status(500).json({
                error: 'Unable to create checkout',
                message: 'Something went wrong while creating the Dodo checkout. Please try again.',
            });
        }
    }

    // Indian users (INR) -> Razorpay Subscriptions
    const planId = billingCycle === 'annual' && configData.razorpay.proAnnualPlanId
        ? configData.razorpay.proAnnualPlanId
        : configData.razorpay.proMonthlyPlanId;

    if (!configData.razorpay.keyId || !configData.razorpay.keySecret || !planId) {
        return res.status(501).json({
            error: 'Checkout setup required',
            message: 'Razorpay Pro plan is not configured yet.',
            setupRequired: true,
            gateway: 'razorpay',
            pricing: configData.plans.pro,
        });
    }

    const razorpay = new Razorpay({
        key_id: configData.razorpay.keyId,
        key_secret: configData.razorpay.keySecret,
    });

    try {
        const subscriptionPayload = {
            plan_id: planId,
            total_count: billingCycle === 'annual' ? 10 : 120,
            quantity: 1,
            customer_notify: 1,
            notes: {
                user_id: user.id,
                email: user.email || '',
                plan: 'pro',
                currency: configData.currency,
                billing_cycle: billingCycle,
                intro_offer: applyIntroOffer ? 'true' : 'false',
                intro_amount: String(configData.plans.pro.introOffer.amount),
                renewal_amount: String(
                    billingCycle === 'annual'
                        ? configData.plans.pro.annualMonthlyPrice
                        : configData.plans.pro.monthlyPrice
                ),
            },
        };

        const offerApplied = applyIntroOffer && Boolean(configData.razorpay.proFirstMonthOfferId);
        if (offerApplied) {
            subscriptionPayload.offer_id = configData.razorpay.proFirstMonthOfferId;
        } else if (applyIntroOffer) {
            console.info('[billing] RAZORPAY_PRO_INTRO_OFFER_ID is not configured; continuing without an offer.');
            subscriptionPayload.notes.intro_offer = 'false';
        }

        const subscription = await razorpay.subscriptions.create(subscriptionPayload);
        await updateCheckoutReference(user.id, subscription.id, 'razorpay');

        return res.json({
            gateway: 'razorpay',
            checkoutUrl: subscription.short_url,
            subscriptionId: subscription.id,
            introOfferApplied: offerApplied,
            pricing: configData.plans.pro,
        });
    } catch (error) {
        console.error('[billing] Razorpay checkout failed:', error?.error || error);

        return res.status(500).json({
            error: 'Unable to create checkout',
            message: 'Something went wrong while creating the Pro checkout. Please try again.',
        });
    }
}

function isValidDodoSessionProduct(session, billing) {
    const allowed = [billing.dodo.proMonthlyProductId, billing.dodo.proAnnualProductId].filter(Boolean);
    if (allowed.length === 0) return true;
    const productIds = [];
    if (session?.product_id) productIds.push(session.product_id);
    if (Array.isArray(session?.product_cart)) {
        for (const item of session.product_cart) {
            if (item?.product_id) productIds.push(item.product_id);
        }
    }
    if (productIds.length === 0) return true;
    return productIds.some((id) => allowed.includes(id));
}

async function verifyDodoCheckout(req, res, user, sessionId) {
    const billing = await getDynamicBillingConfig('USD', supabase);
    if (!billing.dodo.apiKey) {
        return res.status(501).json({ error: 'Dodo Payments checkout setup required' });
    }

    const expectedSessionId = user.app_metadata?.dodo_checkout_session_id;
    if (expectedSessionId && expectedSessionId !== sessionId) {
        return res.status(403).json({ error: 'Checkout session does not belong to this user' });
    }

    try {
        const session = await fetchDodoCheckoutSession({
            apiKey: billing.dodo.apiKey,
            environment: billing.dodo.environment,
            sessionId,
        });

        const ownerId = session.metadata?.user_id;
        if (!ownerId || ownerId !== user.id) {
            return res.status(403).json({ error: 'Subscription does not belong to this user' });
        }

        if (!isValidDodoSessionProduct(session, billing)) {
            return res.status(400).json({ error: 'Unexpected Dodo product' });
        }

        const status = String(session.payment_status || session.status || '').toLowerCase();
        if (['failed', 'expired', 'cancelled'].includes(status)) {
            await markPaymentNotCompleted(user.id, status === 'failed' ? 'payment_failed' : status);
            return res.status(402).json({ error: 'Payment was not completed', status });
        }
        if (!['succeeded', 'paid', 'complete', 'completed', 'active'].includes(status)) {
            return res.status(402).json({ error: 'Payment not completed yet', status });
        }

        await markPaymentSuccess(user.id, session, {
            introApplied: session.metadata?.intro_offer === 'true',
            subscriptionId: session.subscription_id || null,
            paymentId: session.payment_id || null,
            gateway: 'dodo',
        });

        return res.json({ verified: true, gateway: 'dodo', plan: 'pro', dmLimit: 20000 });
    } catch (error) {
        console.error('[billing] Dodo verification failed:', error?.message || error);
        return res.status(502).json({ error: 'Unable to verify checkout with Dodo Payments' });
    }
}

async function verifyCheckoutHandler(req, res) {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    const user = await getUser(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    let body;
    try {
        body = await getJsonBody(req);
    } catch {
        return res.status(400).json({ error: 'Invalid payload' });
    }

    if (body.gateway === 'dodo' || body.session_id) {
        const sessionId = String(body.session_id || '');
        if (!sessionId) return res.status(400).json({ error: 'Missing Dodo session_id' });
        return verifyDodoCheckout(req, res, user, sessionId);
    }

    const paymentId = String(body.razorpay_payment_id || '');
    const subscriptionId = String(body.razorpay_subscription_id || '');
    const signature = String(body.razorpay_signature || '');
    if (!paymentId || !subscriptionId || !signature) {
        return res.status(400).json({ error: 'Missing Razorpay payment verification fields' });
    }

    const billing = await getDynamicBillingConfig('INR', supabase);
    if (!billing.razorpay.keyId || !billing.razorpay.keySecret) {
        return res.status(501).json({ error: 'Checkout setup required' });
    }

    const settings = await getSafeSettings(user.id);
    if (settings.razorpay_subscription_id !== subscriptionId) {
        return res.status(403).json({ error: 'Subscription does not belong to this user' });
    }

    const expected = crypto
        .createHmac('sha256', billing.razorpay.keySecret)
        .update(`${paymentId}|${subscriptionId}`)
        .digest('hex');
    const valid = Buffer.byteLength(expected) === Buffer.byteLength(signature)
        && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
    if (!valid) return res.status(401).json({ error: 'Invalid payment signature' });

    try {
        const razorpay = new Razorpay({ key_id: billing.razorpay.keyId, key_secret: billing.razorpay.keySecret });
        const subscription = await razorpay.subscriptions.fetch(subscriptionId);
        if (subscription.notes?.user_id && subscription.notes.user_id !== user.id) {
            return res.status(403).json({ error: 'Subscription does not belong to this user' });
        }
        if (!isValidRazorpayPlanId(subscription.plan_id, [billing.razorpay.proMonthlyPlanId, billing.razorpay.proAnnualPlanId])) {
            return res.status(400).json({ error: 'Unexpected Razorpay plan' });
        }
        const subStatus = String(subscription.status || '').toLowerCase();
        if (['cancelled', 'halted', 'expired'].includes(subStatus)) {
            await markPaymentNotCompleted(user.id, subStatus === 'expired' ? 'expired' : subStatus === 'cancelled' ? 'cancelled' : 'payment_failed');
            return res.status(402).json({ error: 'Payment was not completed', status: subStatus });
        }
        if (!['active', 'authenticated'].includes(subStatus)) {
            return res.status(402).json({ error: 'Payment not completed yet', status: subStatus });
        }

        await markPaymentSuccess(user.id, subscription, {
            introApplied: Boolean(billing.razorpay.proFirstMonthOfferId && subscription.offer_id === billing.razorpay.proFirstMonthOfferId),
            subscriptionId,
            paymentId,
            gateway: 'razorpay',
        });
        await safeReferral(async () => {
            const paid = await razorpay.payments.fetch(paymentId);
            if (paid?.status !== 'captured') return;
            await recordReferralCommission(supabase, {
                userId: user.id,
                paymentId,
                amountMinor: paid.amount,
                currency: paid.currency,
                gateway: 'razorpay',
            });
        }, 'commission');
        return res.json({ verified: true, gateway: 'razorpay', plan: 'pro', dmLimit: 20000 });
    } catch (error) {
        console.error('[billing] Payment verification failed:', error?.error || error);
        return res.status(502).json({ error: 'Unable to verify subscription with Razorpay' });
    }
}

async function webhookHandler(req, res) {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    const billing = await getDynamicBillingConfig('INR', supabase);
    const rawBody = await getRawBody(req);
    const signature = req.headers['x-razorpay-signature'];

    if (!verifySignature(rawBody, signature, billing.razorpay.webhookSecret)) {
        return res.status(401).json({ error: 'Invalid signature' });
    }

    let event;

    try {
        event = JSON.parse(rawBody.toString());
    } catch {
        return res.status(400).json({ error: 'Invalid payload' });
    }

    const subscription = event.payload?.subscription?.entity;
    const payment = event.payload?.payment?.entity;
    const entity = subscription || payment || {};
    const notes = { ...(payment?.notes || {}), ...(subscription?.notes || {}) };
    // Renewal payment entities often carry no notes; fall back to the stored subscription id.
    const userId = notes.user_id
        || await userIdForSubscription('razorpay_subscription_id', subscription?.id || payment?.subscription_id);
    const introApplied = notes.intro_offer === 'true';

    const dynamicPlans = [billing.razorpay.proMonthlyPlanId, billing.razorpay.proAnnualPlanId];
    const isProPayment =
        String(notes.plan || '').toLowerCase() === 'pro' ||
        isValidRazorpayPlanId(entity.plan_id, dynamicPlans) ||
        isValidRazorpayPlanId(subscription?.plan_id, dynamicPlans);

    if ((event.event === 'subscription.charged' || event.event === 'payment.captured') && userId && isProPayment) {
        await markPaymentSuccess(userId, subscription || entity, {
            introApplied,
            subscriptionId: subscription?.id || payment?.subscription_id || null,
            paymentId: payment?.id || null,
            gateway: 'razorpay',
        });
        if (payment?.id && String(payment.status || 'captured') === 'captured') {
            await safeReferral(() => recordReferralCommission(supabase, {
                userId,
                paymentId: payment.id,
                amountMinor: payment.amount,
                currency: payment.currency,
                gateway: 'razorpay',
            }), 'commission');
        }
    }

    if (event.event === 'refund.processed' || event.event === 'payment.refunded') {
        const refundedPaymentId = event.payload?.refund?.entity?.payment_id || payment?.id;
        await safeReferral(() => reverseReferralCommission(supabase, refundedPaymentId), 'reversal');
    }

    if ((event.event === 'payment.failed' || event.event === 'subscription.payment_failed') && userId && isProPayment) {
        await markPaymentNotCompleted(userId, 'payment_failed');
    }

    if ((event.event === 'subscription.cancelled' || event.event === 'subscription.paused') && userId && isProPayment) {
        await markPaymentNotCompleted(userId, 'cancelled');
    }

    if ((event.event === 'subscription.completed' || event.event === 'subscription.expired') && userId && isProPayment) {
        await markPaymentNotCompleted(userId, 'expired');
    }

    return res.status(200).json({ received: true });
}

async function dodoWebhookHandler(req, res) {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    const billing = await getDynamicBillingConfig('USD', supabase);
    const rawBody = await getRawBody(req);

    if (!verifyDodoWebhookSignature(rawBody, req.headers, billing.dodo.webhookKey)) {
        return res.status(401).json({ error: 'Invalid Dodo webhook signature' });
    }

    let event;
    try {
        event = JSON.parse(rawBody.toString());
    } catch {
        return res.status(400).json({ error: 'Invalid payload' });
    }

    const data = event.data || {};
    const metadata = data.metadata || {};
    const userId = metadata.user_id || await userIdForSubscription('dodo_subscription_id', data.subscription_id);
    const introApplied = metadata.intro_offer === 'true';

    if (['subscription.active', 'subscription.renewed', 'payment.succeeded'].includes(event.type) && userId) {
        await markPaymentSuccess(userId, data, {
            introApplied,
            subscriptionId: data.subscription_id || null,
            paymentId: data.payment_id || null,
            gateway: 'dodo',
        });
    }

    // Only payment events carry the charged amount; subscription.* events do not.
    if (event.type === 'payment.succeeded' && userId && data.payment_id) {
        await safeReferral(() => recordReferralCommission(supabase, {
            userId,
            paymentId: data.payment_id,
            amountMinor: data.total_amount,
            currency: data.currency,
            gateway: 'dodo',
        }), 'commission');
    }

    if (event.type === 'refund.succeeded' && data.payment_id) {
        await safeReferral(() => reverseReferralCommission(supabase, data.payment_id), 'reversal');
    }

    if (['payment.failed', 'subscription.on_hold', 'subscription.failed'].includes(event.type) && userId) {
        await markPaymentNotCompleted(userId, 'payment_failed');
    }

    if (event.type === 'subscription.cancelled' && userId) {
        await markPaymentNotCompleted(userId, 'cancelled');
    }

    if (event.type === 'subscription.expired' && userId) {
        await markPaymentNotCompleted(userId, 'expired');
    }

    return res.status(200).json({ received: true });
}

async function cancelSubscriptionHandler(req, res) {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    const user = await getUser(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const settings = await getSafeSettings(user.id);
    const dodoSubId = settings.dodo_subscription_id || user.app_metadata?.dodo_subscription_id || null;
    const razorpaySubId = settings.razorpay_subscription_id || user.app_metadata?.razorpay_subscription_id || null;

    try {
        if (dodoSubId) {
            const billing = await getDynamicBillingConfig('USD', supabase);
            if (!billing.dodo.apiKey) return res.status(501).json({ error: 'Dodo Payments is not configured.' });
            await cancelDodoSubscription({
                apiKey: billing.dodo.apiKey,
                environment: billing.dodo.environment,
                subscriptionId: dodoSubId,
            });
        } else if (razorpaySubId) {
            const billing = await getDynamicBillingConfig('INR', supabase);
            if (!billing.razorpay.keyId || !billing.razorpay.keySecret) {
                return res.status(501).json({ error: 'Razorpay is not configured.' });
            }
            const razorpay = new Razorpay({ key_id: billing.razorpay.keyId, key_secret: billing.razorpay.keySecret });
            await razorpay.subscriptions.cancel(razorpaySubId);
        } else {
            return res.status(400).json({ error: 'No active subscription found to cancel.' });
        }

        await markPaymentNotCompleted(user.id, 'cancelled');
        return res.json({ success: true, status: 'cancelled' });
    } catch (error) {
        console.error('[billing] Subscription cancellation failed:', error?.message || error);
        return res.status(502).json({ error: 'Unable to cancel subscription. Please contact support.' });
    }
}

async function abandonCheckoutHandler(req, res) {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    const user = await getUser(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const settings = await getSafeSettings(user.id);
    if (settings.subscription_status !== 'payment_pending') {
        return res.json({ status: settings.subscription_status || 'inactive', unchanged: true });
    }

    let body = {};
    try {
        body = await getJsonBody(req);
    } catch {
        body = {};
    }

    const gateway = body.gateway || settings.payment_gateway || user.app_metadata?.payment_gateway || 'razorpay';

    // Re-check gateway first so a race with a completed payment never falsely fails.
    try {
        if (gateway === 'dodo') {
            const billing = await getDynamicBillingConfig('USD', supabase);
            const sessionId = String(body.session_id || user.app_metadata?.dodo_checkout_session_id || '');
            if (billing.dodo.apiKey && sessionId) {
                const session = await fetchDodoCheckoutSession({
                    apiKey: billing.dodo.apiKey,
                    environment: billing.dodo.environment,
                    sessionId,
                });
                const status = String(session?.payment_status || session?.status || '').toLowerCase();
                if (['succeeded', 'paid', 'complete', 'completed', 'active'].includes(status) && session?.metadata?.user_id === user.id) {
                    await markPaymentSuccess(user.id, session, {
                        introApplied: session.metadata?.intro_offer === 'true',
                        subscriptionId: session.subscription_id || null,
                        paymentId: session.payment_id || null,
                        gateway: 'dodo',
                    });
                    return res.json({ verified: true, status: 'active' });
                }
            }
        } else if (settings.razorpay_subscription_id) {
            const billing = await getDynamicBillingConfig('INR', supabase);
            if (billing.razorpay.keyId && billing.razorpay.keySecret) {
                const razorpay = new Razorpay({ key_id: billing.razorpay.keyId, key_secret: billing.razorpay.keySecret });
                const sub = await razorpay.subscriptions.fetch(settings.razorpay_subscription_id);
                const status = String(sub?.status || '').toLowerCase();
                if ((status === 'active' || (status === 'authenticated' && Number(sub?.paid_count || 0) > 0)) && isValidRazorpayPlanId(sub?.plan_id, [billing.razorpay.proMonthlyPlanId, billing.razorpay.proAnnualPlanId])) {
                    await markPaymentSuccess(user.id, sub, {
                        introApplied: Boolean(billing.razorpay.proFirstMonthOfferId && sub.offer_id === billing.razorpay.proFirstMonthOfferId),
                        subscriptionId: settings.razorpay_subscription_id,
                        gateway: 'razorpay',
                    });
                    return res.json({ verified: true, status: 'active' });
                }
            }
        }
    } catch (err) {
        console.warn('[billing] Gateway re-check during abandon failed:', err?.message || err);
    }

    await markPaymentNotCompleted(user.id, 'payment_failed');
    return res.json({ status: 'payment_failed' });
}

export default async function handler(req, res) {
    const action = String(req.query.action || req.params?.action || 'pricing');

    if (action !== 'webhook' && action !== 'dodo-webhook') cors(req, res);
    if (req.method === 'OPTIONS') return res.status(200).end();

    if (action === 'pricing') return pricingHandler(req, res);
    if (action === 'checkout') return checkoutHandler(req, res);
    if (action === 'verify') return verifyCheckoutHandler(req, res);
    if (action === 'abandon') return abandonCheckoutHandler(req, res);
    if (action === 'cancel') return cancelSubscriptionHandler(req, res);
    if (action === 'webhook') return webhookHandler(req, res);
    if (action === 'dodo-webhook') return dodoWebhookHandler(req, res);

    return res.status(400).json({ error: 'Unsupported billing action.' });
}
