import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { matchFlowForEvent } from './flowEngine.js';
import { resolveGeoPricing, getBillingConfig } from './billingConfig.js';
import { verifyDodoWebhookSignature } from './dodoApi.js';

// 1. Flow engine matching
const flows = [
    {
        id: 'flow-1',
        enabled: true,
        trigger_type: 'Comment keyword',
        graph: {
            nodes: [
                { id: 't1', type: 'trigger', data: { keywords: ['link', 'catalog'], mediaId: 'media_123', publicReply: 'Sent!' } },
                { id: 'm1', type: 'message', data: { message: 'Here is your link', url: 'https://dmgennie.in/guide', buttonLabel: 'Open Guide' } },
            ],
            edges: [{ source: 't1', target: 'm1' }],
        },
    },
];

const matchedComment = matchFlowForEvent(flows, { kind: 'comment', text: 'Please send LINK', mediaId: 'media_123' });
assert.equal(matchedComment?.flowId, 'flow-1');
assert.equal(matchedComment?.publicReply, 'Sent!');
assert.ok(matchedComment?.dmMessage.includes('https://dmgennie.in/guide'));

// Wrong post mediaId should not match
assert.equal(matchFlowForEvent(flows, { kind: 'comment', text: 'link', mediaId: 'media_999' }), null);
// DM event should not match comment-only flow
assert.equal(matchFlowForEvent(flows, { kind: 'dm', text: 'link' }), null);

// 2. Geo pricing & gateway routing (India -> Razorpay, Non-India -> Dodo Payments)
assert.deepEqual(resolveGeoPricing({ headers: { 'x-vercel-ip-country': 'IN' } }, 'USD'), {
    country: 'IN',
    currency: 'INR',
    gateway: 'razorpay',
});
assert.deepEqual(resolveGeoPricing({ headers: { 'x-vercel-ip-country': 'US' } }, 'INR'), {
    country: 'US',
    currency: 'USD',
    gateway: 'dodo',
});
assert.deepEqual(resolveGeoPricing({ headers: { 'cloudfront-viewer-country': 'IN' } }, 'USD'), {
    country: 'IN',
    currency: 'INR',
    gateway: 'razorpay',
});
assert.deepEqual(resolveGeoPricing({ headers: { 'cloudfront-viewer-country': 'GB' } }, 'INR'), {
    country: 'GB',
    currency: 'USD',
    gateway: 'dodo',
});
assert.equal(getBillingConfig('INR').gateway, 'razorpay');
assert.equal(getBillingConfig('USD').gateway, 'dodo');

// 3. Dodo Payments Standard Webhooks signature verification
const rawSecret = Buffer.from('dodo_test_webhook_secret_key').toString('base64');
const webhookKey = `whsec_${rawSecret}`;
const payload = JSON.stringify({ type: 'subscription.active', data: { subscription_id: 'sub_123' } });
const webhookId = 'msg_123';
const webhookTimestamp = String(Math.floor(Date.now() / 1000));
const sig = crypto
    .createHmac('sha256', Buffer.from(rawSecret, 'base64'))
    .update(`${webhookId}.${webhookTimestamp}.${payload}`)
    .digest('base64');

const validHeaders = {
    'webhook-id': webhookId,
    'webhook-timestamp': webhookTimestamp,
    'webhook-signature': `v1,${sig}`,
};
assert.equal(verifyDodoWebhookSignature(Buffer.from(payload), validHeaders, webhookKey), true);
assert.equal(verifyDodoWebhookSignature(Buffer.from(payload), { ...validHeaders, 'webhook-signature': 'v1,invalid' }, webhookKey), false);

console.log('flowEngine, geo-billing & dodoApi tests passed');
