import { getBillingConfig } from './billingConfig.js';

export function formatNumber(value) {
    return Number(value || 0);
}

// Every admin tab needs the full auth user list. Fetching it is the slowest part of
// each admin request (and far slower when GoTrue's listUsers errors and we fall back
// to one lookup per user), so keep a short-lived in-memory copy and share in-flight loads.
const AUTH_USERS_TTL_MS = 60_000;
let authUsersCache = { users: null, expiresAt: 0, pending: null };

export function invalidateAuthUsersCache() {
    authUsersCache = { users: null, expiresAt: 0, pending: null };
}

export async function listAuthUsers(supabase, { fresh = false } = {}) {
    if (!fresh && authUsersCache.users && authUsersCache.expiresAt > Date.now()) {
        return authUsersCache.users;
    }
    if (!fresh && authUsersCache.pending) return authUsersCache.pending;

    const pending = loadAuthUsers(supabase)
        .then((users) => {
            if (authUsersCache.pending === pending) {
                authUsersCache = { users, expiresAt: Date.now() + AUTH_USERS_TTL_MS, pending: null };
            }
            return users;
        })
        .catch((err) => {
            if (authUsersCache.pending === pending) authUsersCache.pending = null;
            throw err;
        });
    authUsersCache.pending = pending;
    return pending;
}

async function loadAuthUsers(supabase) {
    const allUsers = [];
    let page = 1;
    const perPage = 1000;

    try {
        while (true) {
            const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
            if (error) throw error;

            const users = data?.users || [];
            allUsers.push(...users);
            if (users.length < perPage) break;
            page += 1;
        }
        return allUsers;
    } catch (err) {
        // "Database error finding users" here usually means a row in auth.users was
        // inserted by hand with NULL token columns (confirmation_token, recovery_token, ...).
        // Set those columns to '' in the SQL editor to get the fast path back.
        console.warn('[adminUtils] listUsers failed, falling back to per-user lookup:', err?.message || err);
        const [{ data: settingsRows }, { data: roleRows }] = await Promise.all([
            supabase.from('user_settings').select('user_id'),
            supabase.from('user_roles').select('user_id'),
        ]);

        const ids = Array.from(new Set([
            ...(settingsRows || []).map((r) => r.user_id),
            ...(roleRows || []).map((r) => r.user_id),
        ].filter(Boolean)));

        return Promise.all(
            ids.map(async (id) => {
                try {
                    const { data, error } = await supabase.auth.admin.getUserById(id);
                    if (!error && data?.user) return data.user;
                } catch {
                    // skip unreadable row
                }
                return { id, email: 'unknown@user', user_metadata: {}, app_metadata: {}, created_at: null };
            })
        );
    }
}

export function userDisplayName(user) {
    return user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Creator';
}

export function userRole(user, roleRows = []) {
    return roleRows.find((row) => row.user_id === user.id)?.role || user?.app_metadata?.role || 'user';
}

export function userPlan(user) {
    return user?.app_metadata?.plan || 'Starter';
}

export function paginateItems(items = [], { page = 1, limit = 50 } = {}) {
    const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / safeLimit));
    const safePage = Math.min(Math.max(Number(page) || 1, 1), totalPages);
    const offset = (safePage - 1) * safeLimit;
    return {
        items: items.slice(offset, offset + safeLimit),
        pagination: {
            total,
            page: safePage,
            limit: safeLimit,
            totalPages,
        },
    };
}

export function inferUserGateway(settings = {}, user = null) {
    const explicit = String(settings.payment_gateway || user?.app_metadata?.payment_gateway || '').toLowerCase();
    if (explicit === 'dodo' || explicit === 'razorpay') return explicit;
    if (settings.dodo_subscription_id || user?.app_metadata?.dodo_subscription_id) return 'dodo';
    if (settings.razorpay_subscription_id || user?.app_metadata?.razorpay_subscription_id) return 'razorpay';
    return 'none';
}

export function buildAdminBillingSummary(settingsRows = [], usersById = new Map()) {
    const inrPrice = getBillingConfig('INR').plans.pro.monthlyPrice;
    const usdPrice = getBillingConfig('USD').plans.pro.monthlyPrice;

    let activeSubscriptions = 0;
    let razorpaySubscribers = 0;
    let dodoSubscribers = 0;
    let paymentFailedUsers = 0;
    let cancelledUsers = 0;
    const subscribers = [];

    for (const row of settingsRows) {
        const plan = String(row.subscription_plan || 'starter').toLowerCase();
        const status = String(row.subscription_status || 'inactive').toLowerCase();
        const user = usersById.get(row.user_id);
        const gateway = inferUserGateway(row, user);

        if (status === 'payment_failed') paymentFailedUsers += 1;
        if (status === 'cancelled') cancelledUsers += 1;

        if (plan === 'pro' && status === 'active') {
            activeSubscriptions += 1;
            if (gateway === 'dodo') dodoSubscribers += 1;
            else razorpaySubscribers += 1;
        }

        if (plan === 'pro' || gateway !== 'none' || ['payment_pending', 'payment_failed', 'cancelled'].includes(status)) {
            subscribers.push({
                userId: row.user_id,
                email: user?.email || 'Unknown user',
                name: user ? userDisplayName(user) : 'Unknown',
                plan: plan === 'pro' ? 'Pro' : 'Starter',
                status,
                gateway: gateway === 'none' ? 'manual' : gateway,
                currency: gateway === 'dodo' ? 'USD' : 'INR',
                amount: plan === 'pro' ? (gateway === 'dodo' ? usdPrice : inrPrice) : 0,
                currentPeriodEnd: row.current_period_end || null,
            });
        }
    }

    return {
        activeSubscriptions,
        razorpaySubscribers,
        dodoSubscribers,
        paymentFailedUsers,
        cancelledUsers,
        estimatedMrrInr: razorpaySubscribers * inrPrice,
        estimatedMrrUsd: dodoSubscribers * usdPrice,
        subscribers,
    };
}

export function deduplicateAdminContacts(activityRows = [], userById = new Map()) {
    const byKey = new Map();

    for (const item of activityRows) {
        const username = item.username || 'Unknown Instagram user';
        const key = `${item.user_id}:${username.toLowerCase()}`;
        const existing = byKey.get(key);

        if (existing) {
            existing.interactions += 1;
            continue;
        }

        const owner = userById.get(item.user_id);
        byKey.set(key, {
            id: item.id,
            ownerId: item.user_id,
            ownerEmail: owner?.email || 'Unknown user',
            ownerName: owner ? userDisplayName(owner) : 'Unknown user',
            instagramUser: username,
            email: item.email || 'No email captured',
            source: item.trigger_keyword ? `Keyword: ${item.trigger_keyword}` : 'Direct / Automation',
            keyword: item.keyword || item.trigger_keyword || 'Unknown',
            status: item.status || 'Unknown',
            interactions: 1,
            joinedAt: item.created_at,
        });
    }

    return Array.from(byKey.values());
}
