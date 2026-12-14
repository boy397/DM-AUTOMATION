import { supabase, requireAdmin, cors } from '../server/supabaseApi.js';
import {
    buildAdminBillingSummary,
    deduplicateAdminContacts,
    formatNumber,
    inferUserGateway,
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

async function overviewHandler(_req, res) {
    const [users, settingsResult, triggersResult, flowsResult, activityResult] = await Promise.all([
        listAuthUsers(supabase),
        supabase.from('user_settings').select('*'),
        supabase.from('triggers').select('id'),
        supabase.from('flows').select('id'),
        supabase.from('activity_log').select('*').order('created_at', { ascending: false }).limit(25),
    ]);

    const settings = settingsResult.data || [];
    const triggers = triggersResult.data || [];
    const flows = flowsResult.data || [];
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
            totalAutomations: triggers.length + flows.length,
            totalTriggers: triggers.length,
            totalFlows: flows.length,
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
        const activity = activityResult.data || [];
        const query = String(req.query.search || '').trim().toLowerCase();

        const triggerItems = (triggersResult.data || []).map((trigger) => {
            const owner = userById.get(trigger.user_id);
            const triggerActivity = activity.filter((item) => item.user_id === trigger.user_id && item.trigger_keyword === trigger.keyword);
            return {
                id: trigger.id,
                kind: 'Trigger',
                ownerId: trigger.user_id,
                ownerEmail: owner?.email || 'Unknown user',
                ownerName: owner ? userDisplayName(owner) : 'Unknown user',
                keyword: trigger.keyword || 'Unknown',
                replyMessage: trigger.reply_message || '',
                status: trigger.enabled ? 'Live' : 'Paused',
                dmsSent: triggerActivity.filter((item) => item.status === 'sent').length,
                failed: triggerActivity.filter((item) => item.status !== 'sent').length,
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

export default async function handler(req, res) {
    cors(req, res);
    if (req.method === 'OPTIONS') return res.status(200).end();

    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const action = String(req.query.action || 'overview');
    try {
        if (action === 'overview') return overviewHandler(req, res);
        if (action === 'users') return usersHandler(req, res, admin);
        if (action === 'automations') return automationsHandler(req, res);
        if (action === 'contacts') return contactsHandler(req, res);
        return res.status(400).json({ error: 'Unsupported admin action.' });
    } catch (error) {
        console.error('[admin] Request failed:', error?.message || error);
        return res.status(500).json({ error: 'Unable to load admin data.' });
    }
}
