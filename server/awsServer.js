import 'dotenv/config';
import WebSocket from 'ws';
if (typeof globalThis.WebSocket === 'undefined') {
    globalThis.WebSocket = WebSocket;
}
import express from 'express';
import corsMiddleware from 'cors';
import activityHandler from '../api/activity.js';
import adminHandler from '../api/admin.js';
import authHandler from '../api/auth.js';
import billingHandler from '../api/billing.js';
import contactsHandler from '../api/contacts.js';
import dashboardHandler from '../api/dashboard.js';
import flowsHandler from '../api/flows.js';
import meHandler from '../api/me.js';
import sessionHandler from '../api/session.js';
import triggersHandler from '../api/triggers.js';
import webhookHandler from '../api/webhook.js';
import { startPaymentPoller } from './paymentPoller.js';
import { createRateLimiter } from './rateLimit.js';
import { getAllowedCorsOrigins } from './supabaseApi.js';

const app = express();
const PORT = Number(process.env.PORT || 3000);
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Basic HTTP security headers on all backend responses.
app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
});

// Preserve raw request bytes for webhook HMAC signature verification.
const RAW_WEBHOOK_PATHS = ['/webhook', '/api/webhook', '/api/billing/webhook', '/api/billing/dodo-webhook'];
app.use(RAW_WEBHOOK_PATHS, express.raw({ type: '*/*' }));

app.use((req, res, next) => {
    if (RAW_WEBHOOK_PATHS.includes(req.path)) return next();
    express.json({ limit: '2mb' })(req, res, (err) => {
        if (err) return res.status(400).json({ error: 'Invalid JSON payload' });
        express.urlencoded({ extended: true })(req, res, next);
    });
});

// Helper to inject fixed query params (mirroring vercel.json rewrites) safely in Express 5.
function withQuery(defaults, handler) {
    return (req, res, next) => {
        const merged = { ...(req.query || {}) };
        for (const [key, value] of Object.entries(defaults)) {
            if (merged[key] === undefined) {
                merged[key] = typeof value === 'function' ? value(req) : value;
            }
        }
        Object.defineProperty(req, 'query', {
            value: merged,
            writable: true,
            configurable: true,
        });
        return Promise.resolve(handler(req, res)).catch(next);
    };
}

// Health check for AWS ALB / ECS / Load Balancer target groups.
app.get(['/health', '/api/health'], (_req, res) => {
    res.status(200).json({ ok: true, service: 'dmgenie-api' });
});

// Tiered API rate limiting (webhooks & health checks are exempt).
const isWebhookRequest = (req) => {
    const p = req.path || '';
    const action = String(req.query?.action || '');
    return p === '/webhook' || p === '/api/webhook' || p.endsWith('/webhook') || p.endsWith('/dodo-webhook') || action === 'webhook' || action === 'dodo-webhook';
};

// Strict CORS enforcement for browser API requests (allows same-origin/no-Origin & webhooks).
const apiCors = corsMiddleware({
    origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (getAllowedCorsOrigins().includes(origin)) return callback(null, true);
        const err = new Error('Origin not allowed by CORS');
        err.statusCode = 403;
        return callback(err, false);
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 86400,
    optionsSuccessStatus: 204,
});

app.use((req, res, next) => {
    if (isWebhookRequest(req)) return next();
    return apiCors(req, res, (err) => {
        if (err) {
            return res.status(403).json({ error: 'Origin not allowed by CORS' });
        }
        return next();
    });
});

const authRateLimiter = createRateLimiter({
    keyPrefix: 'auth',
    windowMs: 15 * 60 * 1000,
    max: 30,
    message: 'Too many authentication requests. Please wait a few minutes and try again.',
});
const billingRateLimiter = createRateLimiter({
    keyPrefix: 'billing',
    windowMs: 10 * 60 * 1000,
    max: 25,
    skip: isWebhookRequest,
    message: 'Too many billing requests. Please wait a moment and try again.',
});
const apiRateLimiter = createRateLimiter({
    keyPrefix: 'api',
    windowMs: 60 * 1000,
    max: 120,
    skip: (req) => isWebhookRequest(req) || req.path === '/health' || req.path === '/api/health',
});

app.use(['/api/auth', '/auth'], authRateLimiter);
app.use('/api/billing', billingRateLimiter);
app.use('/api', apiRateLimiter);

// Core APIs
app.all('/api/session', (req, res, next) => Promise.resolve(sessionHandler(req, res)).catch(next));
app.all('/api/me', (req, res, next) => Promise.resolve(meHandler(req, res)).catch(next));
app.all('/api/settings', withQuery({ action: 'settings' }, meHandler));
app.all('/api/activity', (req, res, next) => Promise.resolve(activityHandler(req, res)).catch(next));
app.all('/api/contacts', (req, res, next) => Promise.resolve(contactsHandler(req, res)).catch(next));
app.all('/api/inbox', withQuery({ action: 'inbox' }, contactsHandler));
app.all('/api/dashboard', (req, res, next) => Promise.resolve(dashboardHandler(req, res)).catch(next));
app.all('/api/dashboard/metrics', withQuery({ action: 'metrics' }, dashboardHandler));

// Automations (Triggers & Flows)
app.all('/api/triggers', (req, res, next) => Promise.resolve(triggersHandler(req, res)).catch(next));
app.all('/api/triggers/:id', withQuery({ id: (req) => req.params.id }, triggersHandler));
app.all('/api/flows', (req, res, next) => Promise.resolve(flowsHandler(req, res)).catch(next));

// Billing (Razorpay + Dodo Payments)
app.all('/api/billing', (req, res, next) => Promise.resolve(billingHandler(req, res)).catch(next));
app.all('/api/billing/:action', withQuery({ action: (req) => req.params.action }, billingHandler));

// Admin
app.all('/api/admin', (req, res, next) => Promise.resolve(adminHandler(req, res)).catch(next));
app.all('/api/admin/:action', withQuery({ action: (req) => req.params.action }, adminHandler));

// Instagram & Google OAuth, Media, Profile & Meta Compliance Callbacks
app.all('/api/auth', (req, res, next) => Promise.resolve(authHandler(req, res)).catch(next));
app.all(['/api/auth/google', '/auth/google'], withQuery({ action: 'google' }, authHandler));
app.all(['/api/auth/google/callback', '/auth/google/callback'], withQuery({ action: 'google-callback' }, authHandler));
app.all(['/api/auth/instagram', '/auth/instagram'], withQuery({ action: 'instagram' }, authHandler));
app.all(['/api/auth/instagram/callback', '/auth/instagram/callback'], withQuery({ action: 'callback' }, authHandler));
app.all(['/api/auth/instagram/disconnect', '/auth/instagram/disconnect'], withQuery({ action: 'disconnect' }, authHandler));
app.all('/api/instagram/profile', withQuery({ action: 'profile' }, authHandler));
app.all('/api/instagram/media', withQuery({ action: 'media' }, authHandler));
app.all('/api/meta/data-deletion', withQuery({ action: 'data-deletion' }, authHandler));
app.all('/api/meta/deauthorize', withQuery({ action: 'deauthorize' }, authHandler));

// Meta Instagram Webhook
app.all(['/webhook', '/api/webhook'], (req, res, next) => Promise.resolve(webhookHandler(req, res)).catch(next));

app.use((err, _req, res, _next) => {
    console.error('[awsServer] Unhandled error:', err?.message || err);
    if (!res.headersSent) res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`[awsServer] DM-GENIE API listening on port ${PORT}`);
    startPaymentPoller();
});

