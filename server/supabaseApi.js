import WebSocket from 'ws';
if (typeof globalThis.WebSocket === 'undefined') {
    globalThis.WebSocket = WebSocket;
}
import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
    process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false } }
);

export async function getUserId(req) {
    const user = await getUser(req);
    return user?.id || null;
}

// A dashboard load fires several API calls at once, and each one used to verify the same
// bearer token against Supabase Auth (a network round trip). Remember verified tokens
// briefly, and share in-flight lookups, so a page load costs one auth round trip.
const USER_CACHE_TTL_MS = 30_000;
const USER_CACHE_MAX = 500;
const userCache = new Map();

function tokenExpiryMs(token) {
    try {
        const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
        return Number(payload.exp) * 1000 || 0;
    } catch {
        return 0;
    }
}

async function verifyToken(token) {
    try {
        const { data, error } = await supabase.auth.getUser(token);
        if (error || !data?.user) return null;
        return data.user;
    } catch {
        return null;
    }
}

export async function getUser(req) {
    const auth = req.headers.authorization || req.headers.Authorization;
    if (!auth || !auth.startsWith('Bearer ')) return null;
    const token = auth.split(' ')[1];
    if (!token) return null;

    const now = Date.now();
    const cached = userCache.get(token);
    if (cached && cached.expiresAt > now) return cached.promise;

    const promise = verifyToken(token);
    // Never cache past the JWT's own expiry.
    const exp = tokenExpiryMs(token);
    const expiresAt = Math.min(now + USER_CACHE_TTL_MS, exp || now + USER_CACHE_TTL_MS);
    if (userCache.size >= USER_CACHE_MAX) {
        for (const [key, entry] of userCache) {
            if (entry.expiresAt <= now || userCache.size >= USER_CACHE_MAX) userCache.delete(key);
            if (userCache.size < USER_CACHE_MAX / 2) break;
        }
    }
    userCache.set(token, { promise, expiresAt });
    // Failed verifications are not remembered: a retry right after should hit Auth again.
    promise.then((user) => { if (!user) userCache.delete(token); });
    return promise;
}

export async function getUserRole(userId, user) {
    const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId)
        .single();

    if (data?.role) return data.role;

    const appRole = user?.app_metadata?.role;
    if (appRole === 'admin' || appRole === 'user') return appRole;

    if (!error || error.code === 'PGRST116') {
        await supabase.from('user_roles').upsert({ user_id: userId, role: 'user', updated_at: new Date().toISOString() });
    }

    return 'user';
}

export async function requireAdmin(req, res) {
    const user = await getUser(req);
    if (!user) {
        res.status(401).json({ error: 'Unauthorized' });
        return null;
    }

    const role = await getUserRole(user.id, user);
    if (role !== 'admin') {
        res.status(403).json({ error: 'Access denied' });
        return null;
    }

    return { user, role };
}

export async function ensureSettings(userId) {
    const { data } = await supabase
        .from('user_settings')
        .select('*')
        .eq('user_id', userId)
        .single();
    if (data) return data;
    const { data: created } = await supabase
        .from('user_settings')
        .insert({ user_id: userId, subscription_plan: 'starter', subscription_status: 'inactive' })
        .select()
        .single();
    return created;
}

export function getAllowedCorsOrigins() {
    const origins = ['https://www.dmgennie.in', 'https://dmgennie.in', 'https://dm-gennie-in.vercel.app'];
    for (const envOrigin of [process.env.FRONTEND_URL, process.env.APP_URL]) {
        const clean = String(envOrigin || '').trim().replace(/\/+$/, '');
        if (clean && !origins.includes(clean)) origins.push(clean);
    }
    if (process.env.NODE_ENV !== 'production') {
        origins.push('http://localhost:5173', 'http://localhost:8080');
    }
    return origins;
}

export function cors(req, res) {
    const origin = req?.headers?.origin;
    if (origin && getAllowedCorsOrigins().includes(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}
