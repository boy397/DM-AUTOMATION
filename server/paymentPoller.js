import Razorpay from 'razorpay';
import { supabase } from './supabaseApi.js';
import { getDynamicBillingConfig, isValidRazorpayPlanId } from './billingConfig.js';
import { fetchDodoCheckoutSession } from './dodoApi.js';
import { markPaymentNotCompleted, markPaymentSuccess } from '../api/billing.js';

const DODO_SUCCESS_STATUSES = new Set(['succeeded', 'paid', 'complete', 'completed', 'active']);
const DODO_FAILED_STATUSES = new Set(['failed', 'expired', 'cancelled']);

const DEFAULT_PENDING_TIMEOUT_MS = Number(process.env.PAYMENT_PENDING_TIMEOUT_MS || 15 * 60 * 1000);

function isStalePendingRow(row, nowMs, timeoutMs) {
    if (!row?.updated_at || !Number.isFinite(timeoutMs) || timeoutMs <= 0) return false;
    const updatedMs = Date.parse(row.updated_at);
    return Number.isFinite(updatedMs) && (nowMs - updatedMs) >= timeoutMs;
}

/**
 * Reconciles `payment_pending` user_settings rows directly against Razorpay and
 * Dodo Payments APIs so missed redirects, delayed webhooks, or abandoned checkouts
 * are recovered or marked failed.
 */
export async function reconcilePendingPayments({
    supabaseClient = supabase,
    getBillingConfigFn = (currency) => getDynamicBillingConfig(currency, supabaseClient),
    createRazorpayClient = (keyId, keySecret) => new Razorpay({ key_id: keyId, key_secret: keySecret }),
    fetchDodoSessionFn = fetchDodoCheckoutSession,
    markSuccessFn = markPaymentSuccess,
    markNotCompletedFn = markPaymentNotCompleted,
    pendingTimeoutMs = DEFAULT_PENDING_TIMEOUT_MS,
    nowMs = Date.now(),
} = {}) {
    const { data: pendingRows, error } = await supabaseClient
        .from('user_settings')
        .select('user_id, payment_gateway, razorpay_subscription_id, updated_at')
        .eq('subscription_status', 'payment_pending')
        .limit(50);

    if (error) {
        console.warn('[paymentPoller] Failed to query pending payments:', error.message);
        return { checked: 0, activated: 0, closed: 0 };
    }

    if (!pendingRows?.length) {
        return { checked: 0, activated: 0, closed: 0 };
    }

    const rzpBilling = await getBillingConfigFn('INR');
    const dodoBilling = await getBillingConfigFn('USD');
    const razorpay = rzpBilling.razorpay.keyId && rzpBilling.razorpay.keySecret
        ? createRazorpayClient(rzpBilling.razorpay.keyId, rzpBilling.razorpay.keySecret)
        : null;

    let activated = 0;
    let closed = 0;

    for (const row of pendingRows) {
        const userId = row.user_id;
        if (!userId) continue;

        try {
            if (row.payment_gateway !== 'dodo' && row.razorpay_subscription_id && razorpay) {
                const sub = await razorpay.subscriptions.fetch(row.razorpay_subscription_id);
                const status = String(sub?.status || '').toLowerCase();

                if ((status === 'active' || (status === 'authenticated' && Number(sub?.paid_count || 0) > 0)) && isValidRazorpayPlanId(sub?.plan_id, [rzpBilling.razorpay.proMonthlyPlanId, rzpBilling.razorpay.proAnnualPlanId])) {
                    const introApplied = Boolean(
                        rzpBilling.razorpay.proFirstMonthOfferId && sub.offer_id === rzpBilling.razorpay.proFirstMonthOfferId
                    );
                    await markSuccessFn(userId, sub, {
                        introApplied,
                        subscriptionId: row.razorpay_subscription_id,
                        gateway: 'razorpay',
                    });
                    activated += 1;
                } else if (['cancelled', 'halted', 'expired'].includes(status)) {
                    const mapped = status === 'expired' ? 'expired' : status === 'cancelled' ? 'cancelled' : 'payment_failed';
                    await markNotCompletedFn(userId, mapped);
                    closed += 1;
                } else if (isStalePendingRow(row, nowMs, pendingTimeoutMs)) {
                    await markNotCompletedFn(userId, 'payment_failed');
                    closed += 1;
                }
                continue;
            }

            if (row.payment_gateway === 'dodo' && dodoBilling.dodo.apiKey) {
                const { data: { user } } = await supabaseClient.auth.admin.getUserById(userId);
                const sessionId = user?.app_metadata?.dodo_checkout_session_id;
                if (!sessionId) continue;

                const session = await fetchDodoSessionFn({
                    apiKey: dodoBilling.dodo.apiKey,
                    environment: dodoBilling.dodo.environment,
                    sessionId,
                });

                if (session?.metadata?.user_id && session.metadata.user_id !== userId) continue;

                const status = String(session?.payment_status || session?.status || '').toLowerCase();
                if (DODO_SUCCESS_STATUSES.has(status)) {
                    await markSuccessFn(userId, session, {
                        introApplied: session.metadata?.intro_offer === 'true',
                        subscriptionId: session.subscription_id || null,
                        paymentId: session.payment_id || null,
                        gateway: 'dodo',
                    });
                    activated += 1;
                } else if (DODO_FAILED_STATUSES.has(status)) {
                    await markNotCompletedFn(userId, status === 'failed' ? 'payment_failed' : status);
                    closed += 1;
                } else if (isStalePendingRow(row, nowMs, pendingTimeoutMs)) {
                    await markNotCompletedFn(userId, 'payment_failed');
                    closed += 1;
                }
            }
        } catch (err) {
            console.warn(`[paymentPoller] Reconciliation error for user ${userId}:`, err?.message || err);
        }
    }

    return { checked: pendingRows.length, activated, closed };
}

/**
 * Starts the background payment reconciliation poller in the Express server.
 */
export function startPaymentPoller({
    intervalMs = Number(process.env.PAYMENT_POLL_INTERVAL_MS || 30_000),
    initialDelayMs = 15_000,
} = {}) {
    if (process.env.PAYMENT_POLL_ENABLED === 'false') {
        return { stop: () => {} };
    }

    let inFlight = false;
    let stopped = false;

    const tick = async () => {
        if (stopped || inFlight) return;
        inFlight = true;
        try {
            const result = await reconcilePendingPayments();
            if (result.activated > 0 || result.closed > 0) {
                console.log(`[paymentPoller] Reconciled ${result.checked} pending: activated=${result.activated}, closed=${result.closed}`);
            }
        } catch (err) {
            console.warn('[paymentPoller] Poll tick failed:', err?.message || err);
        } finally {
            inFlight = false;
        }
    };

    const initTimer = setTimeout(tick, initialDelayMs);
    const intervalTimer = setInterval(tick, intervalMs);
    initTimer.unref?.();
    intervalTimer.unref?.();

    return {
        stop: () => {
            stopped = true;
            clearTimeout(initTimer);
            clearInterval(intervalTimer);
        },
    };
}

