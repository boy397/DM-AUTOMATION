import Razorpay from 'razorpay';
import { supabase, requireAdmin, cors } from '../server/supabaseApi.js';
import {
    getDynamicBillingConfig,
    invalidateBillingOverridesCache,
} from '../server/billingConfig.js';
import { updateDodoProductPrice } from '../server/dodoApi.js';
import {
    buildAdminBillingSummary,
    deduplicateAdminContacts,
    formatNumber,
    inferUserGateway,
    invalidateAuthUsersCache,
    listAuthUsers,
    paginateItems,
    userDisplayName,
    userPlan,
    userRole,
} from '../server/adminUtils.js';

function mapUser(user, settingsByUser, roles) {
    const settings = settingsByUser.get(user.id) || {};
    const plan = String(settings.subscription_plan || userPlan(user)).toLowerCase() === 'pro' ? 'Pro' : 'Starter';
    return {
        id: user.id,
        email: user.email,
        name: userDisplayName(user),
        role: userRole(user, roles),
        plan,
        paymentGateway: inferUserGateway(settings, user),
        suspended: Boolean(user.banned_until && new Date(user.banned_until) > new Date()),
        connectedInstagram: Boolean(settings.page_access_token && settings.instagram_account_id),
        instagramHandle: settings.instagram_handle || 'Instagram not connected',
        dmsSent: settings.total_dms_sent || 0,
        contacts: settings.total_links_sent || 0,
        introOfferUsed: Boolean(settings.has_used_pro_intro_offer || user.app_metadata?.has_used_pro_intro_offer),
        proIntroStartedAt: settings.pro_intro_started_at || user.app_metadata?.pro_intro_started_at || null,
        subscriptionStatus: settings.subscription_status || user.app_metadata?.subscription_status || 'free',
        createdAt: user.created_at,
        lastSignInAt: user.last_sign_in_at,
    };
}

// Columns the overview/billing summary reads. Avoids pulling access tokens and other
// wide columns for every user on each load.
const OVERVIEW_SETTINGS_COLUMNS = [
    'user_id', 'page_access_token', 'instagram_account_id',
    'total_dms_sent', 'total_links_sent', 'failed_dms',
    'subscription_plan', 'subscription_status', 'current_period_end',
    'payment_gateway', 'dodo_subscription_id', 'razorpay_subscription_id',
].join(',');

async function overviewHandler(_req, res) {
    const [users, settingsResult, triggersResult, flowsResult, activityResult] = await Promise.all([
        listAuthUsers(supabase),
        supabase.from('user_settings').select(OVERVIEW_SETTINGS_COLUMNS),
        supabase.from('triggers').select('id', { count: 'exact', head: true }),
        supabase.from('flows').select('id', { count: 'exact', head: true }),
        supabase.from('activity_log').select('id,user_id,username,keyword,trigger_keyword,status,created_at').order('created_at', { ascending: false }).limit(25),
    ]);

    const settings = settingsResult.data || [];
    const triggerCount = triggersResult.count || 0;
    const flowCount = flowsResult.count || 0;
    const activity = activityResult.data || [];
    const activeUsers = settings.filter((row) => row.page_access_token && row.instagram_account_id).length;
    const totals = settings.reduce((acc, row) => ({
        dms: acc.dms + formatNumber(row.total_dms_sent),
        contacts: acc.contacts + formatNumber(row.total_links_sent),
        failed: acc.failed + formatNumber(row.failed_dms),
    }), { dms: 0, contacts: 0, failed: 0 });
    const userById = new Map(users.map((user) => [user.id, user]));
    const billing = buildAdminBillingSummary(settings, userById);

    return res.json({
        metrics: {
            totalUsers: users.length,
            activeUsers,
            totalAutomations: triggerCount + flowCount,
            totalTriggers: triggerCount,
            totalFlows: flowCount,
            totalDmsSent: totals.dms,
            totalContacts: totals.contacts,
            failedMessages: totals.failed,
            revenue: billing.estimatedMrrInr,
            revenueInr: billing.estimatedMrrInr,
            revenueUsd: billing.estimatedMrrUsd,
            activeSubscriptions: billing.activeSubscriptions,
            razorpaySubscribers: billing.razorpaySubscribers,
            dodoSubscribers: billing.dodoSubscribers,
            paymentFailedUsers: billing.paymentFailedUsers,
            cancelledUsers: billing.cancelledUsers,
        },
        subscribers: billing.subscribers,
        recentSignups: users
            .slice()
            .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
            .slice(0, 8)
            .map((user) => ({
                id: user.id,
                email: user.email,
                name: userDisplayName(user),
                createdAt: user.created_at,
                plan: user.app_metadata?.plan || 'Starter',
            })),
        recentActivity: activity.map((item) => {
            const owner = userById.get(item.user_id);
            return {
                id: item.id,
                ownerEmail: owner?.email || 'Unknown user',
                user: item.username || 'Unknown Instagram user',
                keyword: item.keyword || item.trigger_keyword || 'Unknown',
                status: item.status || 'Unknown',
                createdAt: item.created_at,
            };
        }),
    });
}

async function usersHandler(req, res, admin) {
    if (req.method === 'GET') {
        const [users, settingsResult, rolesResult] = await Promise.all([
            listAuthUsers(supabase),
            supabase.from('user_settings').select('*'),
            supabase.from('user_roles').select('*'),
        ]);
        const query = String(req.query.search || '').trim().toLowerCase();
        const settingsByUser = new Map((settingsResult.data || []).map((row) => [row.user_id, row]));
        const roles = rolesResult.data || [];
        const filtered = users
            .map((user) => mapUser(user, settingsByUser, roles))
            .filter((user) => !query || `${user.name} ${user.email} ${user.instagramHandle}`.toLowerCase().includes(query));

        const paged = paginateItems(filtered, {
            page: req.query.page,
            limit: req.query.limit || 50,
        });
        return res.json({ users: paged.items, pagination: paged.pagination });
    }

    if (req.method === 'PUT') {
        const { userId, action, plan, role } = req.body || {};
        if (!userId || !action) return res.status(400).json({ error: 'Missing user action.' });

        if (action === 'suspend') {
            if (userId === admin.user.id) {
                return res.status(400).json({ error: 'You cannot suspend your own admin account.' });
            }
            const { error } = await supabase.auth.admin.updateUserById(userId, { banned_until: '2999-12-31T23:59:59.000Z' });
            if (error) throw error;
            return res.json({ success: true });
        }

        if (action === 'activate') {
            const { error } = await supabase.auth.admin.updateUserById(userId, { banned_until: null });
            if (error) throw error;
            return res.json({ success: true });
        }

        if (action === 'role') {
            const safeRole = String(role || 'user').trim().toLowerCase() === 'admin' ? 'admin' : 'user';
            if (userId === admin.user.id && safeRole !== 'admin') {
                return res.status(400).json({ error: 'You cannot revoke your own admin access.' });
            }
            const { data: { user }, error: userError } = await supabase.auth.admin.getUserById(userId);
            if (userError) throw userError;
            const { error } = await supabase.auth.admin.updateUserById(userId, {
                app_metadata: { ...(user?.app_metadata || {}), role: safeRole },
            });
            if (error) throw error;
            await supabase.from('user_roles').upsert({
                user_id: userId,
                role: safeRole,
                updated_at: new Date().toISOString(),
            }, { onConflict: 'user_id' });
            return res.json({ success: true });
        }

        if (action === 'plan') {
            const safePlan = String(plan || 'starter').trim().toLowerCase() === 'pro' ? 'pro' : 'starter';
            const subscriptionStatus = safePlan === 'pro' ? 'active' : 'inactive';
            const dmLimit = safePlan === 'pro' ? 20000 : 1000;
            const { data: { user }, error: userError } = await supabase.auth.admin.getUserById(userId);
            if (userError) throw userError;
            const { error } = await supabase.auth.admin.updateUserById(userId, {
                app_metadata: {
                    ...(user?.app_metadata || {}),
                    plan: safePlan,
                    subscription_status: subscriptionStatus,
                    dm_limit: dmLimit,
                },
            });
            if (error) throw error;
            await supabase.from('user_settings').upsert({
                user_id: userId,
                subscription_plan: safePlan,
                subscription_status: subscriptionStatus,
                dm_limit: dmLimit,
                updated_at: new Date().toISOString(),
            }, { onConflict: 'user_id' });
            return res.json({ success: true });
        }

        if (action === 'subscriptionStatus') {
            const status = String(req.body?.status || 'inactive').trim().toLowerCase();
            const safeStatus = ['active', 'inactive', 'cancelled', 'expired', 'payment_pending'].includes(status) ? status : 'inactive';
            const { data: { user }, error: userError } = await supabase.auth.admin.getUserById(userId);
            if (userError) throw userError;
            const { error } = await supabase.auth.admin.updateUserById(userId, {
                app_metadata: { ...(user?.app_metadata || {}), subscription_status: safeStatus },
            });
            if (error) throw error;
            await supabase.from('user_settings').upsert({
                user_id: userId,
                subscription_status: safeStatus,
                updated_at: new Date().toISOString(),
            }, { onConflict: 'user_id' });
            return res.json({ success: true });
        }

        return res.status(400).json({ error: 'Unsupported admin action.' });
    }

    return res.status(405).json({ error: 'Method not allowed' });
}

function extractFlowSummary(flow) {
    const nodes = Array.isArray(flow?.graph?.nodes) ? flow.graph.nodes : [];
    const triggerNode = nodes.find((n) => n?.data?.keywords || n?.data?.keyword || String(n?.type || '').toLowerCase().includes('trigger'));
    const msgNode = nodes.find((n) => n?.data?.message || n?.data?.text);
    const kw = Array.isArray(triggerNode?.data?.keywords)
        ? triggerNode.data.keywords.join(', ')
        : triggerNode?.data?.keyword || flow.name || 'Flow';
    return {
        keyword: kw,
        replyMessage: msgNode?.data?.message || msgNode?.data?.text || `${nodes.length} nodes`,
    };
}

async function automationsHandler(req, res) {
    if (req.method === 'GET') {
        const [users, triggersResult, flowsResult, activityResult] = await Promise.all([
            listAuthUsers(supabase),
            supabase.from('triggers').select('*').order('created_at', { ascending: false }),
            supabase.from('flows').select('id,user_id,name,enabled,trigger_type,graph,created_at,updated_at').order('updated_at', { ascending: false }),
            supabase.from('activity_log').select('user_id,trigger_keyword,status').limit(5000),
        ]);
        const userById = new Map(users.map((user) => [user.id, user]));
        const statsByTrigger = new Map();
        for (const item of activityResult.data || []) {
            const key = `${item.user_id}:${item.trigger_keyword}`;
            const stats = statsByTrigger.get(key) || { sent: 0, failed: 0 };
            if (item.status === 'sent') stats.sent += 1;
            else stats.failed += 1;
            statsByTrigger.set(key, stats);
        }
        const query = String(req.query.search || '').trim().toLowerCase();

        const triggerItems = (triggersResult.data || []).map((trigger) => {
            const owner = userById.get(trigger.user_id);
            const stats = statsByTrigger.get(`${trigger.user_id}:${trigger.keyword}`) || { sent: 0, failed: 0 };
            return {
                id: trigger.id,
                kind: 'Trigger',
                ownerId: trigger.user_id,
                ownerEmail: owner?.email || 'Unknown user',
                ownerName: owner ? userDisplayName(owner) : 'Unknown user',
                keyword: trigger.keyword || 'Unknown',
                replyMessage: trigger.reply_message || '',
                status: trigger.enabled ? 'Live' : 'Paused',
                dmsSent: stats.sent,
                failed: stats.failed,
                createdAt: trigger.created_at,
                updatedAt: trigger.updated_at || trigger.created_at,
            };
        });

        const flowItems = (flowsResult.data || []).map((flow) => {
            const owner = userById.get(flow.user_id);
            const summary = extractFlowSummary(flow);
            return {
                id: flow.id,
                kind: 'Flow',
                ownerId: flow.user_id,
                ownerEmail: owner?.email || 'Unknown user',
                ownerName: owner ? userDisplayName(owner) : 'Unknown user',
                keyword: summary.keyword,
                replyMessage: summary.replyMessage,
                status: flow.enabled ? 'Live' : 'Paused',
                dmsSent: 0,
                failed: 0,
                createdAt: flow.created_at,
                updatedAt: flow.updated_at || flow.created_at,
            };
        });

        const combined = [...triggerItems, ...flowItems]
            .sort((a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime())
            .filter((item) => !query || `${item.ownerEmail} ${item.keyword} ${item.replyMessage} ${item.kind}`.toLowerCase().includes(query));

        const paged = paginateItems(combined, {
            page: req.query.page,
            limit: req.query.limit || 50,
        });
        return res.json({ automations: paged.items, pagination: paged.pagination });
    }

    if (req.method === 'PUT') {
        const { id, enabled, kind } = req.body || {};
        if (!id || typeof enabled !== 'boolean') return res.status(400).json({ error: 'Missing automation update.' });
        const table = String(kind || '').toLowerCase() === 'flow' ? 'flows' : 'triggers';
        const { error } = await supabase.from(table).update({ enabled }).eq('id', id);
        if (error) throw error;
        return res.json({ success: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
}

async function contactsHandler(req, res) {
    const [users, activityResult] = await Promise.all([
        listAuthUsers(supabase),
        supabase.from('activity_log').select('*').order('created_at', { ascending: false }).limit(2000),
    ]);
    const userById = new Map(users.map((user) => [user.id, user]));
    const query = String(req.query.search || '').trim().toLowerCase();
    const deduped = deduplicateAdminContacts(activityResult.data || [], userById)
        .filter((item) => !query || `${item.ownerEmail} ${item.instagramUser} ${item.source} ${item.keyword}`.toLowerCase().includes(query));

    const paged = paginateItems(deduped, {
        page: req.query.page,
        limit: req.query.limit || 50,
    });
    return res.json({ contacts: paged.items, pagination: paged.pagination });
}

async function pricingHandler(req, res, admin) {
    if (req.method === 'GET') {
        const [inr, usd] = await Promise.all([
            getDynamicBillingConfig('INR', supabase),
            getDynamicBillingConfig('USD', supabase),
        ]);
        return res.json({
            pricing: {
                proMonthlyInr: inr.plans.pro.monthlyPrice,
                proAnnualMonthlyInr: inr.plans.pro.annualMonthlyPrice,
                proIntroInr: inr.plans.pro.introOffer.amount,
                razorpayMonthlyPlanId: inr.razorpay.proMonthlyPlanId,
                razorpayAnnualPlanId: inr.razorpay.proAnnualPlanId,
                razorpayIntroOfferId: inr.razorpay.proFirstMonthOfferId,
                proMonthlyUsd: usd.plans.pro.monthlyPrice,
                proAnnualMonthlyUsd: usd.plans.pro.annualMonthlyPrice,
                proIntroUsd: usd.plans.pro.introOffer.amount,
                dodoMonthlyProductId: usd.dodo.proMonthlyProductId,
                dodoAnnualProductId: usd.dodo.proAnnualProductId,
                dodoIntroDiscountCode: usd.dodo.proIntroDiscountCode,
            },
        });
    }

    if (req.method === 'PUT') {
        const body = req.body || {};
        const proMonthlyInr = Math.round(Number(body.proMonthlyInr));
        const proAnnualMonthlyInr = Math.round(Number(body.proAnnualMonthlyInr));
        const proIntroInr = Math.round(Number(body.proIntroInr ?? 1));
        const proMonthlyUsd = Number(body.proMonthlyUsd);
        const proAnnualMonthlyUsd = Number(body.proAnnualMonthlyUsd);
        const proIntroUsd = Number(body.proIntroUsd ?? 1);

        if (
            !Number.isFinite(proMonthlyInr) || proMonthlyInr <= 0 ||
            !Number.isFinite(proAnnualMonthlyInr) || proAnnualMonthlyInr <= 0 ||
            !Number.isFinite(proIntroInr) || proIntroInr < 0 ||
            !Number.isFinite(proMonthlyUsd) || proMonthlyUsd <= 0 ||
            !Number.isFinite(proAnnualMonthlyUsd) || proAnnualMonthlyUsd <= 0 ||
            !Number.isFinite(proIntroUsd) || proIntroUsd < 0
        ) {
            return res.status(400).json({ error: 'All plan prices must be valid positive numbers.' });
        }

        const [prevInr, prevUsd] = await Promise.all([
            getDynamicBillingConfig('INR', supabase),
            getDynamicBillingConfig('USD', supabase),
        ]);

        let razorpayMonthlyPlanId = String(body.razorpayMonthlyPlanId ?? prevInr.razorpay.proMonthlyPlanId ?? '').trim();
        let razorpayAnnualPlanId = String(body.razorpayAnnualPlanId ?? prevInr.razorpay.proAnnualPlanId ?? '').trim();
        const razorpayIntroOfferId = String(body.razorpayIntroOfferId ?? '').trim();
        const dodoMonthlyProductId = String(body.dodoMonthlyProductId ?? prevUsd.dodo.proMonthlyProductId ?? '').trim();
        const dodoAnnualProductId = String(body.dodoAnnualProductId ?? prevUsd.dodo.proAnnualProductId ?? '').trim();
        const dodoIntroDiscountCode = String(body.dodoIntroDiscountCode ?? '').trim();

        const sync = { razorpay: { synced: false, warnings: [] }, dodo: { synced: false, warnings: [] } };

        // Sync Razorpay Plans when INR prices change or plan IDs are missing.
        if (prevInr.razorpay.keyId && prevInr.razorpay.keySecret) {
            const razorpay = new Razorpay({ key_id: prevInr.razorpay.keyId, key_secret: prevInr.razorpay.keySecret });
            try {
                if (proMonthlyInr !== prevInr.plans.pro.monthlyPrice || !razorpayMonthlyPlanId) {
                    const createdMonthly = await razorpay.plans.create({
                        period: 'monthly',
                        interval: 1,
                        item: {
                            name: `DM-GENIE Pro Monthly (INR ${proMonthlyInr})`,
                            amount: proMonthlyInr * 100,
                            currency: 'INR',
                        },
                    });
                    if (createdMonthly?.id) {
                        razorpayMonthlyPlanId = createdMonthly.id;
                        sync.razorpay.synced = true;
                    }
                }
                if (proAnnualMonthlyInr !== prevInr.plans.pro.annualMonthlyPrice || !razorpayAnnualPlanId) {
                    const createdAnnual = await razorpay.plans.create({
                        period: 'yearly',
                        interval: 1,
                        item: {
                            name: `DM-GENIE Pro Annual (INR ${proAnnualMonthlyInr}/mo)`,
                            amount: proAnnualMonthlyInr * 12 * 100,
                            currency: 'INR',
                        },
                    });
                    if (createdAnnual?.id) {
                        razorpayAnnualPlanId = createdAnnual.id;
                        sync.razorpay.synced = true;
                    }
                }
            } catch (err) {
                sync.razorpay.warnings.push(err?.error?.description || err?.message || 'Unable to create Razorpay plan');
            }
        } else {
            sync.razorpay.warnings.push('Razorpay API keys not configured on backend.');
        }

        // Sync Dodo Payments product prices when USD prices change.
        if (prevUsd.dodo.apiKey) {
            try {
                if (dodoMonthlyProductId && proMonthlyUsd !== prevUsd.plans.pro.monthlyPrice) {
                    await updateDodoProductPrice({
                        apiKey: prevUsd.dodo.apiKey,
                        environment: prevUsd.dodo.environment,
                        productId: dodoMonthlyProductId,
                        usdAmount: proMonthlyUsd,
                        billingCycle: 'monthly',
                    });
                    sync.dodo.synced = true;
                }
                if (dodoAnnualProductId && proAnnualMonthlyUsd !== prevUsd.plans.pro.annualMonthlyPrice) {
                    await updateDodoProductPrice({
                        apiKey: prevUsd.dodo.apiKey,
                        environment: prevUsd.dodo.environment,
                        productId: dodoAnnualProductId,
                        usdAmount: proAnnualMonthlyUsd * 12,
                        billingCycle: 'annual',
                    });
                    sync.dodo.synced = true;
                }
            } catch (err) {
                sync.dodo.warnings.push(err?.message || 'Unable to update Dodo product price');
            }
        } else {
            sync.dodo.warnings.push('Dodo Payments API key not configured on backend.');
        }

        const record = {
            id: 'default',
            pro_monthly_inr: proMonthlyInr,
            pro_annual_monthly_inr: proAnnualMonthlyInr,
            pro_intro_inr: proIntroInr,
            razorpay_monthly_plan_id: razorpayMonthlyPlanId || null,
            razorpay_annual_plan_id: razorpayAnnualPlanId || null,
            razorpay_intro_offer_id: razorpayIntroOfferId || null,
            pro_monthly_usd: proMonthlyUsd,
            pro_annual_monthly_usd: proAnnualMonthlyUsd,
            pro_intro_usd: proIntroUsd,
            dodo_monthly_product_id: dodoMonthlyProductId || null,
            dodo_annual_product_id: dodoAnnualProductId || null,
            dodo_intro_discount_code: dodoIntroDiscountCode || null,
            updated_by: admin.user.id,
            updated_at: new Date().toISOString(),
        };

        const { error } = await supabase
            .from('billing_pricing_config')
            .upsert(record, { onConflict: 'id' });
        if (error) throw error;

        invalidateBillingOverridesCache();

        return res.json({
            success: true,
            pricing: {
                proMonthlyInr,
                proAnnualMonthlyInr,
                proIntroInr,
                razorpayMonthlyPlanId,
                razorpayAnnualPlanId,
                razorpayIntroOfferId,
                proMonthlyUsd,
                proAnnualMonthlyUsd,
                proIntroUsd,
                dodoMonthlyProductId,
                dodoAnnualProductId,
                dodoIntroDiscountCode,
            },
            sync,
        });
    }

    return res.status(405).json({ error: 'Method not allowed' });
}

async function referralsHandler(req, res, admin) {
    if (req.method === 'GET') {
        const [users, payoutsResult, commissionsResult, referralsResult] = await Promise.all([
            listAuthUsers(supabase),
            supabase.from('referral_payouts').select('*').order('created_at', { ascending: false }).limit(500),
            supabase.from('referral_commissions').select('referrer_id,currency,commission_amount,status').limit(20000),
            supabase.from('referrals').select('referrer_id,first_paid_at').limit(20000),
        ]);
        const userById = new Map(users.map((user) => [user.id, user]));
        const byReferrer = new Map();
        const ensure = (id) => {
            if (!byReferrer.has(id)) byReferrer.set(id, { referrals: 0, paying: 0, INR: 0, USD: 0 });
            return byReferrer.get(id);
        };
        for (const row of referralsResult.data || []) {
            const entry = ensure(row.referrer_id);
            entry.referrals += 1;
            if (row.first_paid_at) entry.paying += 1;
        }
        const totals = { INR: { earned: 0, paid: 0 }, USD: { earned: 0, paid: 0 } };
        for (const row of commissionsResult.data || []) {
            if (row.status === 'reversed') continue;
            const amount = Number(row.commission_amount || 0);
            const cur = row.currency === 'USD' ? 'USD' : 'INR';
            ensure(row.referrer_id)[cur] += amount;
            totals[cur].earned += amount;
            if (row.status === 'paid') totals[cur].paid += amount;
        }
        return res.json({
            totals,
            totalReferrals: (referralsResult.data || []).length,
            payouts: (payoutsResult.data || []).map((row) => ({
                id: row.id,
                userEmail: userById.get(row.user_id)?.email || 'Unknown user',
                amount: Number(row.amount),
                currency: row.currency,
                method: row.method_snapshot || {},
                status: row.status,
                referenceId: row.reference_id || '',
                note: row.admin_note || '',
                createdAt: row.created_at,
                processedAt: row.processed_at,
            })),
            topReferrers: Array.from(byReferrer.entries())
                .map(([id, stats]) => ({ id, email: userById.get(id)?.email || 'Unknown user', ...stats }))
                .sort((a, b) => b.referrals - a.referrals)
                .slice(0, 50),
        });
    }

    if (req.method === 'PUT') {
        const { payoutId, status, referenceId, note } = req.body || {};
        if (!payoutId || !['paid', 'rejected'].includes(status)) {
            return res.status(400).json({ error: 'Missing payout decision.' });
        }
        if (status === 'paid' && !String(referenceId || '').trim()) {
            return res.status(400).json({ error: 'Enter the UTR / transaction reference for a paid payout.' });
        }
        const { error } = await supabase.rpc('settle_referral_payout', {
            p_payout_id: payoutId,
            p_status: status,
            p_admin_id: admin.user.id,
            p_reference: String(referenceId || '').trim().slice(0, 120),
            p_note: String(note || '').trim().slice(0, 500),
        });
        if (error) {
            if (/PAYOUT_ALREADY_SETTLED/.test(error.message)) return res.status(409).json({ error: 'This payout was already settled.' });
            if (/PAYOUT_NOT_FOUND/.test(error.message)) return res.status(404).json({ error: 'Payout not found.' });
            throw error;
        }
        return res.json({ success: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
}

async function inquiriesHandler(req, res) {
    if (req.method === 'GET') {
        const { page, limit, offset } = parsePagination(req.query, 50, 200);
        const search = String(req.query.search || '').trim();

        let query = supabase
            .from('enterprise_inquiries')
            .select('id, name, phone, email, status, note, created_at, updated_at', { count: 'exact' })
            .order('created_at', { ascending: false })
            .range(offset, offset + limit - 1);

        if (search) {
            const safe = search.replace(/[%_]/g, '');
            query = query.or(`name.ilike.%${safe}%,email.ilike.%${safe}%,phone.ilike.%${safe}%`);
        }

        const [{ data: rows, count, error }, { count: newCount }] = await Promise.all([
            query,
            supabase
                .from('enterprise_inquiries')
                .select('id', { count: 'exact', head: true })
                .eq('status', 'new'),
        ]);

        if (error) {
            if (/relation .*enterprise_inquiries.* does not exist/i.test(error.message)) {
                return res.json({
                    inquiries: [],
                    newCount: 0,
                    migrationPending: true,
                    pagination: buildPagination(page, limit, 0),
                });
            }
            throw error;
        }

        return res.json({
            inquiries: rows || [],
            newCount: newCount || 0,
            pagination: buildPagination(page, limit, count || 0),
        });
    }

    if (req.method === 'PUT') {
        const { id, status, note } = req.body || {};
        if (!id) return res.status(400).json({ error: 'Missing inquiry id.' });
        const cleanStatus = String(status || '').trim().toLowerCase();
        if (!['new', 'contacted', 'closed'].includes(cleanStatus)) {
            return res.status(400).json({ error: 'Invalid status.' });
        }

        const updates = {
            status: cleanStatus,
            updated_at: new Date().toISOString(),
        };
        if (note !== undefined) {
            updates.note = String(note || '').trim().slice(0, 500);
        }

        const { data, error } = await supabase
            .from('enterprise_inquiries')
            .update(updates)
            .eq('id', id)
            .select('id, name, phone, email, status, note, created_at, updated_at')
            .single();

        if (error) throw error;
        return res.json({ success: true, inquiry: data });
    }

    if (req.method === 'DELETE') {
        const id = String(req.query.id || req.body?.id || '').trim();
        if (!id) return res.status(400).json({ error: 'Missing inquiry id.' });
        const { error } = await supabase.from('enterprise_inquiries').delete().eq('id', id);
        if (error) throw error;
        return res.json({ success: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
}

export default async function handler(req, res) {
    cors(req, res);
    if (req.method === 'OPTIONS') return res.status(200).end();

    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const action = String(req.query.action || 'overview');
    try {
        if (action === 'overview') return await overviewHandler(req, res);
        if (action === 'users') {
            // Suspend/role/plan changes edit auth users; drop the cached list so the
            // table reflects them on the follow-up refresh.
            if (req.method === 'PUT') invalidateAuthUsersCache();
            return await usersHandler(req, res, admin);
        }
        if (action === 'automations') return await automationsHandler(req, res);
        if (action === 'contacts') return await contactsHandler(req, res);
        if (action === 'pricing') return await pricingHandler(req, res, admin);
        if (action === 'referrals') return await referralsHandler(req, res, admin);
        if (action === 'inquiries') return await inquiriesHandler(req, res);
        return res.status(400).json({ error: 'Unsupported admin action.' });
    } catch (error) {
        console.error('[admin] Request failed:', error?.message || error);
        return res.status(500).json({ error: 'Unable to load admin data.' });
    }
}
