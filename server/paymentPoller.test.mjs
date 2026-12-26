import assert from 'node:assert/strict';

process.env.SUPABASE_URL ||= 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-service-role-key';
process.env.RAZORPAY_PRO_MONTHLY_PLAN_ID = 'plan_monthly_test';

const { reconcilePendingPayments } = await import('./paymentPoller.js');

function makeMockSupabase(rows, usersById = {}) {
    return {
        from() {
            return {
                select() {
                    return {
                        eq() {
                            return {
                                limit: async () => ({ data: rows, error: null }),
                            };
                        },
                    };
                },
            };
        },
        auth: {
            admin: {
                getUserById: async (id) => ({ data: { user: usersById[id] || null } }),
            },
        },
    };
}

const mockBillingConfig = (currency) => ({
    currency,
    razorpay: {
        keyId: 'rzp_test_123',
        keySecret: 'rzp_secret_123',
        proMonthlyPlanId: 'plan_monthly_test',
        proAnnualPlanId: 'plan_annual_test',
        proFirstMonthOfferId: 'offer_intro_test',
    },
    dodo: {
        apiKey: 'dodo_test_key',
        environment: 'test_mode',
    },
});

process.env.RAZORPAY_PRO_MONTHLY_PLAN_ID = 'plan_monthly_test';

const activatedCalls = [];
const closedCalls = [];

const result = await reconcilePendingPayments({
    supabaseClient: makeMockSupabase(
        [
            { user_id: 'u_rzp_ok', payment_gateway: 'razorpay', razorpay_subscription_id: 'sub_ok' },
            { user_id: 'u_rzp_cancel', payment_gateway: 'razorpay', razorpay_subscription_id: 'sub_cancel' },
            { user_id: 'u_dodo_ok', payment_gateway: 'dodo', razorpay_subscription_id: null },
        ],
        {
            u_dodo_ok: { id: 'u_dodo_ok', app_metadata: { dodo_checkout_session_id: 'cs_dodo_123' } },
        }
    ),
    getBillingConfigFn: mockBillingConfig,
    createRazorpayClient: () => ({
        subscriptions: {
            fetch: async (id) => {
                if (id === 'sub_ok') {
                    return { id, status: 'active', plan_id: 'plan_monthly_test', offer_id: 'offer_intro_test', paid_count: 1 };
                }
                return { id, status: 'cancelled', plan_id: 'plan_monthly_test' };
            },
        },
    }),
    fetchDodoSessionFn: async ({ sessionId }) => ({
        session_id: sessionId,
        payment_status: 'succeeded',
        subscription_id: 'sub_dodo_99',
        payment_id: 'pay_dodo_99',
        metadata: { user_id: 'u_dodo_ok', intro_offer: 'true' },
    }),
    markSuccessFn: async (userId, _entity, opts) => {
        activatedCalls.push({ userId, ...opts });
    },
    markNotCompletedFn: async (userId, status) => {
        closedCalls.push({ userId, status });
    },
});

assert.deepEqual(result, { checked: 3, activated: 2, closed: 1 });
assert.equal(activatedCalls.length, 2);
assert.equal(activatedCalls[0].userId, 'u_rzp_ok');
assert.equal(activatedCalls[0].introApplied, true);
assert.equal(activatedCalls[0].gateway, 'razorpay');
assert.equal(activatedCalls[1].userId, 'u_dodo_ok');
assert.equal(activatedCalls[1].gateway, 'dodo');
assert.equal(closedCalls.length, 1);
assert.deepEqual(closedCalls[0], { userId: 'u_rzp_cancel', status: 'cancelled' });

// Stale abandoned Razorpay `created` and Dodo `open` sessions should be marked payment_failed.
const staleClosedCalls = [];
const nowMs = Date.UTC(2026, 11, 26, 12, 0, 0);
const staleIso = new Date(nowMs - 20 * 60 * 1000).toISOString();
const freshIso = new Date(nowMs - 2 * 60 * 1000).toISOString();

const staleResult = await reconcilePendingPayments({
    supabaseClient: makeMockSupabase(
        [
            { user_id: 'u_rzp_stale', payment_gateway: 'razorpay', razorpay_subscription_id: 'sub_created_stale', updated_at: staleIso },
            { user_id: 'u_rzp_fresh', payment_gateway: 'razorpay', razorpay_subscription_id: 'sub_created_fresh', updated_at: freshIso },
            { user_id: 'u_dodo_stale', payment_gateway: 'dodo', razorpay_subscription_id: null, updated_at: staleIso },
        ],
        {
            u_dodo_stale: { id: 'u_dodo_stale', app_metadata: { dodo_checkout_session_id: 'cs_dodo_stale' } },
        }
    ),
    getBillingConfigFn: mockBillingConfig,
    createRazorpayClient: () => ({
        subscriptions: {
            fetch: async (id) => ({ id, status: 'created', plan_id: 'plan_monthly_test', paid_count: 0 }),
        },
    }),
    fetchDodoSessionFn: async ({ sessionId }) => ({
        session_id: sessionId,
        payment_status: 'open',
        metadata: { user_id: 'u_dodo_stale' },
    }),
    markSuccessFn: async () => {
        throw new Error('Should not activate stale pending payments');
    },
    markNotCompletedFn: async (userId, status) => {
        staleClosedCalls.push({ userId, status });
    },
    pendingTimeoutMs: 15 * 60 * 1000,
    nowMs,
});

assert.deepEqual(staleResult, { checked: 3, activated: 0, closed: 2 });
assert.deepEqual(staleClosedCalls, [
    { userId: 'u_rzp_stale', status: 'payment_failed' },
    { userId: 'u_dodo_stale', status: 'payment_failed' },
]);

console.log('paymentPoller unit tests passed');
