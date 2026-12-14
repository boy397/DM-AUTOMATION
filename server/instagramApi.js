import crypto from 'crypto';

export const API_VERSION = 'v25.0';

export const INSTAGRAM_BUSINESS_SCOPES = [
    'instagram_business_basic',
    'instagram_business_manage_comments',
    'instagram_business_manage_messages',
];

const ALLOWED_REDIRECT_URIS = new Set([
    'https://dm-gennie-in.vercel.app/auth/instagram/callback',
    'https://dmgennie.in/auth/instagram/callback',
    'https://www.dmgennie.in/auth/instagram/callback',
    'https://api.dmgennie.in/auth/instagram/callback',
    'https://api.dmgennie.in/api/auth/instagram/callback',
]);

/**
 * Validates that the configured Instagram OAuth redirect URI belongs to a
 * sanctioned production (or local dev) callback URL.
 */
export function isValidInstagramRedirectUri(redirectUri) {
    if (!redirectUri || typeof redirectUri !== 'string') return false;
    if (ALLOWED_REDIRECT_URIS.has(redirectUri)) return true;

    const apiBase = (process.env.API_URL || '').trim().replace(/\/+$/, '');
    if (apiBase && apiBase.startsWith('https://')) {
        if (
            redirectUri === `${apiBase}/auth/instagram/callback` ||
            redirectUri === `${apiBase}/api/auth/instagram/callback`
        ) {
            return true;
        }
    }

    if (process.env.NODE_ENV !== 'production') {
        return (
            redirectUri === 'http://localhost:8080/auth/instagram/callback' ||
            redirectUri === 'http://localhost:3000/auth/instagram/callback'
        );
    }

    return false;
}

/**
 * Subscribes a connected Instagram Professional account to real-time comment
 * and messaging webhooks so Meta delivers events for this user.
 */
export async function subscribeInstagramWebhooks({ instagramUserId, accessToken }) {
    if (!instagramUserId || !accessToken) {
        return { ok: false, error: 'Missing Instagram user ID or access token.' };
    }

    try {
        const url = new URL(`https://graph.instagram.com/${API_VERSION}/${encodeURIComponent(instagramUserId)}/subscribed_apps`);
        url.searchParams.set('subscribed_fields', 'comments,messages');
        url.searchParams.set('access_token', accessToken);

        const response = await fetch(url, { method: 'POST' });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            const message = data?.error?.message || `HTTP ${response.status}`;
            console.warn('[Instagram OAuth] Webhook subscription failed:', message);
            return { ok: false, error: message };
        }

        return { ok: Boolean(data?.success ?? true), data };
    } catch (error) {
        const message = error?.message || 'Unknown error';
        console.warn('[Instagram OAuth] Webhook subscription failed:', message);
        return { ok: false, error: message };
    }
}

/**
 * Verifies Meta's signed_request payload (used by Data Deletion and Deauthorize
 * callbacks) against configured app secrets using timing-safe comparison.
 */
export function verifyMetaSignedRequest(signedRequest, secrets = []) {
    if (!signedRequest || typeof signedRequest !== 'string') return null;

    const parts = signedRequest.split('.');
    if (parts.length !== 2) return null;

    const [encodedSig, encodedPayload] = parts;
    if (!encodedSig || !encodedPayload) return null;

    const validSecrets = secrets.filter(Boolean);
    if (validSecrets.length === 0) return null;

    let providedSig;
    try {
        providedSig = Buffer.from(encodedSig.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
    } catch {
        return null;
    }

    const matches = validSecrets.some((secret) => {
        const expectedSig = crypto.createHmac('sha256', secret).update(encodedPayload).digest();
        return expectedSig.length === providedSig.length && crypto.timingSafeEqual(expectedSig, providedSig);
    });

    if (!matches) return null;

    try {
        const json = Buffer.from(encodedPayload.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
        const payload = JSON.parse(json);
        if (payload?.algorithm && String(payload.algorithm).toUpperCase() !== 'HMAC-SHA256') {
            return null;
        }
        return payload;
    } catch {
        return null;
    }
}

/**
 * Extracts Meta's signed_request parameter from JSON, form-urlencoded, or query inputs.
 */
export function extractSignedRequest(req) {
    if (req.body && typeof req.body === 'object' && req.body.signed_request) {
        return String(req.body.signed_request);
    }
    if (typeof req.body === 'string') {
        const params = new URLSearchParams(req.body);
        const value = params.get('signed_request');
        if (value) return value;
    }
    if (req.query?.signed_request) {
        return String(req.query.signed_request);
    }
    return '';
}

/**
 * Clears stored Instagram credentials and marks the account disconnected,
 * matching by internal userId or Instagram account/user ID.
 */
export async function disconnectInstagramAccount(supabase, { userId = null, instagramUserId = null } = {}) {
    if (!userId && !instagramUserId) return { ok: false };

    const now = new Date().toISOString();
    const fullDisconnect = {
        page_access_token: '',
        instagram_access_token: '',
        instagram_account_id: '',
        instagram_user_id: '',
        instagram_username: '',
        instagram_handle: '',
        instagram_token_expires_at: null,
        instagram_permissions: [],
        instagram_connection_status: 'disconnected',
        updated_at: now,
    };

    const applyFilter = (query) => {
        if (userId) return query.eq('user_id', userId);
        const safeId = String(instagramUserId).replace(/[^a-zA-Z0-9_-]/g, '');
        return query.or(`instagram_user_id.eq.${safeId},instagram_account_id.eq.${safeId}`);
    };

    const { error } = await applyFilter(supabase.from('user_settings').update(fullDisconnect));
    if (!error) return { ok: true };

    console.warn('[Instagram OAuth] Full disconnect failed, retrying legacy fields:', error.message);
    const legacyDisconnect = {
        page_access_token: '',
        instagram_account_id: '',
        instagram_handle: '',
        updated_at: now,
    };
    const retry = await applyFilter(supabase.from('user_settings').update(legacyDisconnect));
    return { ok: !retry.error, error: retry.error?.message };
}

const TOKEN_REFRESH_THRESHOLD_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * Refreshes a 60-day Instagram long-lived token when it is within 14 days of
 * expiry, updating `user_settings` and returning the active token.
 */
export async function refreshInstagramTokenIfNeeded(supabase, settings) {
    const token = settings?.page_access_token || settings?.instagram_access_token;
    if (!token || !settings?.user_id || !settings?.instagram_token_expires_at) {
        return token || null;
    }

    const expiresAtMs = new Date(settings.instagram_token_expires_at).getTime();
    if (Number.isNaN(expiresAtMs) || expiresAtMs - Date.now() > TOKEN_REFRESH_THRESHOLD_MS) {
        return token;
    }

    try {
        const url = new URL('https://graph.instagram.com/refresh_access_token');
        url.searchParams.set('grant_type', 'ig_refresh_token');
        url.searchParams.set('access_token', token);

        const response = await fetch(url);
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data?.access_token) {
            console.warn('[Instagram OAuth] Token refresh failed:', data?.error?.message || `HTTP ${response.status}`);
            return token;
        }

        const nextExpiresAt = data.expires_in
            ? new Date(Date.now() + Number(data.expires_in) * 1000).toISOString()
            : null;
        await supabase.from('user_settings').update({
            page_access_token: data.access_token,
            instagram_access_token: data.access_token,
            instagram_token_expires_at: nextExpiresAt,
            updated_at: new Date().toISOString(),
        }).eq('user_id', settings.user_id);

        return data.access_token;
    } catch (error) {
        console.warn('[Instagram OAuth] Token refresh error:', error?.message || error);
        return token;
    }
}
