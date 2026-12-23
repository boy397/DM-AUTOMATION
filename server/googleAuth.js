import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';

function timingSafeEqualText(left, right) {
    const leftBuf = Buffer.from(String(left));
    const rightBuf = Buffer.from(String(right));
    return leftBuf.length === rightBuf.length && crypto.timingSafeEqual(leftBuf, rightBuf);
}

export function createGoogleOAuthState({ mode = 'signin', secret }) {
    if (!secret) return null;
    const payload = {
        mode: mode === 'signup' ? 'signup' : 'signin',
        nonce: crypto.randomBytes(8).toString('hex'),
        expiresAt: Date.now() + 10 * 60 * 1000,
    };
    const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const signature = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
    return `${encoded}.${signature}`;
}

export function verifyGoogleOAuthState(state, secret) {
    if (!secret || typeof state !== 'string') return null;
    const [encoded, signature] = state.split('.');
    if (!encoded || !signature) return null;

    const expected = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
    if (!timingSafeEqualText(signature, expected)) return null;

    try {
        const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
        if (!payload?.expiresAt || payload.expiresAt < Date.now()) return null;
        return payload;
    } catch {
        return null;
    }
}

export function buildGoogleAuthUrl({ clientId, redirectUri, state }) {
    const url = new URL(GOOGLE_AUTH_URL);
    url.searchParams.set('client_id', clientId);
    url.searchParams.set('redirect_uri', redirectUri);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', 'openid email profile');
    url.searchParams.set('prompt', 'select_account');
    url.searchParams.set('state', state);
    return url.toString();
}

export async function exchangeGoogleCode({ code, clientId, clientSecret, redirectUri }) {
    const body = new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
    });

    const response = await fetch(GOOGLE_TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.access_token) {
        throw new Error(data.error_description || data.error || 'Google token exchange failed');
    }
    return data;
}

export async function fetchGoogleUserInfo(accessToken) {
    const response = await fetch(GOOGLE_USERINFO_URL, {
        headers: { Authorization: `Bearer ${accessToken}` },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.email) {
        throw new Error('Unable to fetch Google user profile');
    }
    if (data.email_verified === false) {
        throw new Error('Google email is not verified');
    }
    return {
        sub: String(data.sub || ''),
        email: String(data.email).trim().toLowerCase(),
        name: String(data.name || data.given_name || data.email.split('@')[0] || 'Creator'),
        picture: data.picture ? String(data.picture) : '',
    };
}

/**
 * Ensures the Google-authenticated user has an internal DB account and mints a
 * standard session token pair without routing OAuth through *.supabase.co.
 */
export async function createSessionForGoogleUser({
    supabaseAdmin,
    supabaseUrl,
    supabaseKey,
    googleUser,
}) {
    const { email, name, picture, sub } = googleUser;

    // Create user if new (safe no-op if email already exists).
    const { error: createError } = await supabaseAdmin.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: {
            full_name: name,
            avatar_url: picture,
            google_sub: sub,
        },
    });
    if (createError && !/already|exists|registered/i.test(createError.message)) {
        throw new Error(`Unable to provision user: ${createError.message}`);
    }

    const { data: linkData, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
        type: 'magiclink',
        email,
    });
    const hashedToken = linkData?.properties?.hashed_token;
    if (linkError || !hashedToken) {
        throw new Error(linkError?.message || 'Unable to generate session link');
    }

    const statelessClient = createClient(supabaseUrl, supabaseKey, {
        auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: sessionData, error: verifyError } = await statelessClient.auth.verifyOtp({
        token_hash: hashedToken,
        type: 'magiclink',
    });
    if (verifyError || !sessionData?.session?.access_token) {
        throw new Error(verifyError?.message || 'Unable to create user session');
    }

    return sessionData.session;
}

