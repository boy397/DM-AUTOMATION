import assert from 'node:assert/strict';
import {
    buildReferralCode,
    claimReferral,
    commissionDisplayStatus,
    computeCommission,
    normalizeReferralCode,
    recordReferralCommission,
    referralClaimRejection,
    summarizeCommissions,
    validatePayoutMethod,
    publicPayoutMethod,
} from './referrals.js';

const DAY = 24 * 60 * 60 * 1000;
const now = Date.parse('2026-12-29T00:00:00Z');

// Codes
assert.equal(normalizeReferralCode(' prince4686 '), 'PRINCE4686');
assert.equal(normalizeReferralCode('ab'), null);
assert.equal(normalizeReferralCode('bad-code!'), null);
assert.equal(buildReferralCode('Prince Saini', () => 42), 'PRINCE0042');
assert.equal(buildReferralCode('jo@x.com', () => 7), 'DMG0007');
assert.match(buildReferralCode(''), /^DMG\d{4}$/);

// Commission math: 25%, rounded to paise/cents
assert.equal(computeCommission(499), 124.75);
assert.equal(computeCommission(1), 0.25);
assert.equal(computeCommission(0), 0);
assert.equal(computeCommission(-5), 0);
assert.equal(computeCommission('abc'), 0);

// Claim rules
const fresh = { id: 'u2', created_at: new Date(now - DAY).toISOString() };
assert.equal(referralClaimRejection({ user: fresh, codeOwnerId: 'u1', now }), null);
assert.equal(referralClaimRejection({ user: fresh, codeOwnerId: 'u2', now }), 'self_referral');
assert.equal(referralClaimRejection({ user: fresh, codeOwnerId: null, now }), 'invalid_code');
assert.equal(referralClaimRejection({ user: fresh, codeOwnerId: 'u1', existingReferral: { id: 'r' }, now }), 'already_referred');
assert.equal(referralClaimRejection({ user: { id: 'u2', created_at: new Date(now - 30 * DAY).toISOString() }, codeOwnerId: 'u1', now }), 'account_too_old');
assert.equal(referralClaimRejection({ user: fresh, codeOwnerId: 'u1', settings: { razorpay_payment_id: 'pay_1' }, now }), 'already_paid');

// Status derivation (withdrawable after hold, no cron)
assert.equal(commissionDisplayStatus({ status: 'pending', available_on: new Date(now + DAY).toISOString() }, now), 'Pending');
assert.equal(commissionDisplayStatus({ status: 'pending', available_on: new Date(now - DAY).toISOString() }, now), 'Withdrawable');
assert.equal(commissionDisplayStatus({ status: 'in_payout' }, now), 'Requested');
assert.equal(commissionDisplayStatus({ status: 'reversed' }, now), 'Reversed');

const totals = summarizeCommissions([
    { status: 'pending', available_on: new Date(now + DAY).toISOString(), currency: 'INR', commission_amount: '124.75' },
    { status: 'pending', available_on: new Date(now - DAY).toISOString(), currency: 'INR', commission_amount: '500' },
    { status: 'paid', currency: 'USD', commission_amount: '3.75' },
], now);
assert.deepEqual(totals.INR, { pending: 124.75, withdrawable: 500, requested: 0, paid: 0, reversed: 0 });
assert.equal(totals.USD.paid, 3.75);

// Payout method validation + masking
assert.ok(validatePayoutMethod({ type: 'UPI', holderName: 'A', upiId: 'name@okaxis' }).record);
assert.ok(validatePayoutMethod({ type: 'UPI', holderName: 'A', upiId: 'nope' }).error);
assert.ok(validatePayoutMethod({ type: 'Bank Transfer', holderName: 'A', bankName: 'HDFC', accountNumber: '123', ifsc: 'HDFC0001234' }).error);
const bank = validatePayoutMethod({ type: 'Bank Transfer', holderName: 'A', bankName: 'HDFC', accountNumber: '123456789012', ifsc: 'hdfc0001234' });
assert.equal(bank.record.ifsc, 'HDFC0001234');
const pub = publicPayoutMethod({ ...bank.record, verified: false });
assert.equal(pub.accountLast4, '9012');
assert.equal(JSON.stringify(pub).includes('123456789012'), false, 'full account number must never be returned');

// ── DB flows against a minimal in-memory Supabase fake ──────────────────────
function fakeSupabase(tables) {
    function query(table) {
        const filters = [];
        const state = { op: 'select', payload: null, opts: {} };
        const rows = () => tables[table].filter((r) => filters.every(([k, v, isNull]) => (isNull ? r[k] == null : r[k] === v)));
        const api = {
            select() { return api; },
            eq(k, v) { filters.push([k, v]); return api; },
            is(k) { filters.push([k, null, true]); return api; },
            in() { return api; },
            order() { return api; },
            limit() { return api; },
            insert(payload) { state.op = 'insert'; state.payload = payload; return api; },
            upsert(payload, opts) { state.op = 'upsert'; state.payload = payload; state.opts = opts || {}; return api; },
            update(payload) { state.op = 'update'; state.payload = payload; return api; },
            async maybeSingle() { return run(true); },
            async single() { return run(true); },
            then(resolve, reject) { return run(false).then(resolve, reject); },
        };
        async function run(single) {
            if (state.op === 'insert') {
                if (table === 'referrals' && tables.referrals.some((r) => r.referred_user_id === state.payload.referred_user_id)) {
                    return { data: null, error: { code: '23505' } };
                }
                const row = { id: `${table}_${tables[table].length + 1}`, ...state.payload };
                tables[table].push(row);
                return { data: row, error: null };
            }
            if (state.op === 'upsert') {
                const key = state.opts.onConflict;
                if (tables[table].some((r) => r[key] === state.payload[key])) return { data: null, error: null };
                tables[table].push({ id: `${table}_${tables[table].length + 1}`, ...state.payload });
                return { data: null, error: null };
            }
            if (state.op === 'update') {
                const hit = rows();
                hit.forEach((r) => Object.assign(r, state.payload));
                return { data: hit, error: null };
            }
            const hit = rows();
            return { data: single ? hit[0] || null : hit, error: null };
        }
        return api;
    }
    return { from: query };
}

const tables = {
    referral_codes: [{ user_id: 'referrer', code: 'PRINCE4686' }],
    referrals: [],
    user_settings: [{ user_id: 'newbie' }],
    referral_commissions: [],
};
const db = fakeSupabase(tables);
const newbie = { id: 'newbie', created_at: new Date().toISOString() };

assert.deepEqual(await claimReferral(db, newbie, 'nosuch1'), { claimed: false, reason: 'invalid_code' });
assert.deepEqual(await claimReferral(db, newbie, 'prince4686'), { claimed: true });
assert.deepEqual(await claimReferral(db, newbie, 'PRINCE4686'), { claimed: false, reason: 'already_referred' });
assert.equal(tables.referrals.length, 1);
assert.deepEqual(await claimReferral(db, { id: 'referrer', created_at: new Date().toISOString() }, 'PRINCE4686'), { claimed: false, reason: 'self_referral' });

// ₹499 payment => ₹124.75 commission; the webhook retry with the same payment id is a no-op.
await recordReferralCommission(db, { userId: 'newbie', paymentId: 'pay_1', amountMinor: 49900, currency: 'INR', gateway: 'razorpay' });
await recordReferralCommission(db, { userId: 'newbie', paymentId: 'pay_1', amountMinor: 49900, currency: 'INR', gateway: 'razorpay' });
assert.equal(tables.referral_commissions.length, 1);
assert.equal(tables.referral_commissions[0].commission_amount, 124.75);
assert.equal(tables.referral_commissions[0].referrer_id, 'referrer');
assert.ok(tables.referrals[0].first_paid_at, 'first payment date recorded');

// Renewal = new payment id = new commission (25% recurring).
await recordReferralCommission(db, { userId: 'newbie', paymentId: 'pay_2', amountMinor: 49900, currency: 'inr', gateway: 'razorpay' });
assert.equal(tables.referral_commissions.length, 2);

// Users who were not referred and unsupported currencies earn nothing.
assert.equal(await recordReferralCommission(db, { userId: 'stranger', paymentId: 'pay_3', amountMinor: 49900, currency: 'INR', gateway: 'razorpay' }), null);
assert.equal(await recordReferralCommission(db, { userId: 'newbie', paymentId: 'pay_4', amountMinor: 49900, currency: 'EUR', gateway: 'dodo' }), null);
assert.equal(tables.referral_commissions.length, 2);

console.log('referrals unit tests passed');
