import assert from 'node:assert/strict';
import {
    buildAdminBillingSummary,
    deduplicateAdminContacts,
    inferUserGateway,
    paginateItems,
} from './adminUtils.js';

// 1. Pagination
const paged = paginateItems([1, 2, 3, 4, 5], { page: 2, limit: 2 });
assert.deepEqual(paged.items, [3, 4]);
assert.deepEqual(paged.pagination, { total: 5, page: 2, limit: 2, totalPages: 3 });

// 2. Gateway inference
assert.equal(inferUserGateway({ payment_gateway: 'dodo' }), 'dodo');
assert.equal(inferUserGateway({ razorpay_subscription_id: 'sub_123' }), 'razorpay');
assert.equal(inferUserGateway({}), 'none');

// 3. Billing summary (Razorpay INR + Dodo USD)
const usersById = new Map([
    ['u1', { id: 'u1', email: 'india@example.com', user_metadata: { full_name: 'India User' } }],
    ['u2', { id: 'u2', email: 'global@example.com', user_metadata: { full_name: 'Global User' } }],
]);
const summary = buildAdminBillingSummary([
    { user_id: 'u1', subscription_plan: 'pro', subscription_status: 'active', payment_gateway: 'razorpay' },
    { user_id: 'u2', subscription_plan: 'pro', subscription_status: 'active', payment_gateway: 'dodo' },
    { user_id: 'u3', subscription_plan: 'starter', subscription_status: 'payment_failed' },
], usersById);

assert.equal(summary.activeSubscriptions, 2);
assert.equal(summary.razorpaySubscribers, 1);
assert.equal(summary.dodoSubscribers, 1);
assert.equal(summary.paymentFailedUsers, 1);
assert.equal(summary.estimatedMrrInr, 499);
assert.equal(summary.estimatedMrrUsd, 15);
assert.equal(summary.subscribers.length, 3);

// 4. Deduplicate contacts
const contacts = deduplicateAdminContacts([
    { id: '1', user_id: 'u1', username: '@alice', trigger_keyword: 'link', status: 'sent', created_at: '2026-12-01T10:00:00Z' },
    { id: '2', user_id: 'u1', username: '@alice', trigger_keyword: 'link', status: 'sent', created_at: '2026-12-01T09:00:00Z' },
    { id: '3', user_id: 'u2', username: '@bob', trigger_keyword: 'price', status: 'sent', created_at: '2026-12-01T08:00:00Z' },
], usersById);

assert.equal(contacts.length, 2);
assert.equal(contacts[0].interactions, 2);
assert.equal(contacts[1].interactions, 1);

console.log('adminUtils unit tests passed');

