import 'dotenv/config';
import express from 'express';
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

const app = express();
const PORT = Number(process.env.PORT || 3000);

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

// Helper to inject fixed query params (mirroring vercel.json rewrites).
function withQuery(defaults, handler) {
    return (req, res, next) => {
        for (const [key, value] of Object.entries(defaults)) {
            if (req.query[key] === undefined) {
                req.query[key] = typeof value === 'function' ? value(req) : value;
            }
        }
        return Promise.resolve(handler(req, res)).catch(next);
    };
}

// Health check for AWS ALB / ECS / Load Balancer target groups.
app.get(['/health', '/api/health'], (_req, res) => {
    res.status(200).json({ ok: true, service: 'dmgennie-api' });
});

// Core APIs
app.all('/api/session', (req, res, next) => Promise.resolve(sessionHandler(req, res)).catch(next));
app.all('/api/me', (req, res, next) => Promise.resolve(meHandler(req, res)).catch(next));
app.all('/api/settings', withQuery({ action: 'settings' }, meHandler));
app.all('/api/activity', (req, res, next) => Promise.resolve(activityHandler(req, res)).catch(next));
app.all('/api/contacts', (req, res, next) => Promise.resolve(contactsHandler(req, res)).catch(next));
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

// Instagram OAuth, Media, Profile & Meta Compliance Callbacks
app.all('/api/auth', (req, res, next) => Promise.resolve(authHandler(req, res)).catch(next));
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
    console.log(`[awsServer] DMGennie API listening on port ${PORT}`);
});

