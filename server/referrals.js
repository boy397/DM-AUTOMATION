// Refer & Earn: code generation, signup attribution, commission accrual, payouts.
//
// Program terms (mirrored in the dashboard FAQ): 25% of every successful subscription
// payment by a referred user, held for 7 days, minimum payout ₹500 / $10.
import crypto from 'crypto';

export const COMMISSION_RATE = 25;
export const HOLDING_DAYS = 7;
export const MINIMUM_PAYOUT = { INR: 500, USD: 10 };
// A referral link only counts for a brand-new account: an existing user cannot attach a
// referrer later (e.g. to route a friend's commission to themselves).
export const CLAIM_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

const CODE_PATTERN = /^[A-Z0-9]{4,32}$/;

export function normalizeReferralCode(value) {
    const code = String(value || '').trim().toUpperCase();
    return CODE_PATTERN.test(code) ? code : null;
}

// Readable code: up to 6 letters of the user's name/email + 4 random digits.
export function buildReferralCode(seed, randomInt = crypto.randomInt) {
    const letters = String(seed || '')
        .split('@')[0]
        .normalize('NFKD')
        .replace(/[^A-Za-z]/g, '')
        .toUpperCase()
        .slice(0, 6);
    const prefix = letters.length >= 3 ? letters : 'DMG';
    const digits = String(randomInt(0, 10000)).padStart(4, '0');
    return `${prefix}${digits}`;
}

export function computeCommission(paymentAmount, rate = COMMISSION_RATE) {
    const amount = Number(paymentAmount);
    if (!Number.isFinite(amount) || amount <= 0) return 0;
    return Math.round(amount * rate) / 100;
}

// Validates whether `user` may be attributed to the referrer who owns `codeOwnerId`.
// Returns null when allowed, otherwise a short machine reason.
export function referralClaimRejection({ user, settings, codeOwnerId, existingReferral, now = Date.now() }) {
    if (!user?.id) return 'unauthenticated';
    if (!codeOwnerId) return 'invalid_code';
    if (codeOwnerId === user.id) return 'self_referral';
    if (existingReferral) return 'already_referred';
    const createdAt = new Date(user.created_at || 0).getTime();
    if (!createdAt || now - createdAt > CLAIM_WINDOW_MS) return 'account_too_old';
    if (settings?.razorpay_payment_id || settings?.has_used_pro_intro_offer || settings?.dodo_subscription_id) {
        return 'already_paid';
    }
    return null;
}

// Commission display state. 'withdrawable' is derived so no cron job is needed.
export function commissionDisplayStatus(row, now = Date.now()) {
    if (row.status === 'pending') {
        return new Date(row.available_on).getTime() <= now ? 'Withdrawable' : 'Pending';
    }
    if (row.status === 'in_payout') return 'Requested';
    if (row.status === 'paid') return 'Paid';
    return 'Reversed';
}

export function summarizeCommissions(rows, now = Date.now()) {
    const empty = () => ({ pending: 0, withdrawable: 0, requested: 0, paid: 0, reversed: 0 });
    const totals = { INR: empty(), USD: empty() };
    for (const row of rows) {
        const bucket = totals[row.currency] || (totals[row.currency] = empty());
        const key = commissionDisplayStatus(row, now).toLowerCase();
        bucket[key] = Math.round((bucket[key] + Number(row.commission_amount || 0)) * 100) / 100;
    }
    return totals;
}

export function referredUserStatus(settings, hasCommission, hasRefund) {
    const plan = String(settings?.subscription_plan || '').toLowerCase();
    const status = String(settings?.subscription_status || '').toLowerCase();
    if (hasRefund) return 'Refunded';
    if (plan === 'pro' && status === 'active') return 'Paying';
    if (hasCommission) return 'Churned';
    return 'Joined';
}

export function maskAccount(value) {
    const digits = String(value || '').replace(/\D/g, '');
    return digits ? digits.slice(-4) : '';
}

export function publicPayoutMethod(row) {
    if (!row) return null;
    return {
        type: row.method_type === 'upi' ? 'UPI' : 'Bank Transfer',
        holderName: row.holder_name,
        upiId: row.method_type === 'upi' ? row.upi_id : undefined,
        bankName: row.method_type === 'bank' ? row.bank_name : undefined,
        accountLast4: row.method_type === 'bank' ? maskAccount(row.account_number) : undefined,
        ifsc: row.method_type === 'bank' ? row.ifsc : undefined,
        status: row.verified ? 'Verified' : 'Pending verification',
    };
}

export function validatePayoutMethod(body) {
    const type = body?.type === 'Bank Transfer' || body?.type === 'bank' ? 'bank' : body?.type === 'UPI' || body?.type === 'upi' ? 'upi' : null;
    const holderName = String(body?.holderName || '').trim().slice(0, 120);
    if (!type) return { error: 'Choose UPI or bank transfer.' };
    if (!holderName) return { error: 'Account holder name is required.' };
    if (type === 'upi') {
        const upiId = String(body?.upiId || '').trim();
        if (!/^[\w.-]{2,64}@[\w.-]{2,64}$/.test(upiId)) return { error: 'Enter a valid UPI ID.' };
        return { record: { method_type: 'upi', holder_name: holderName, upi_id: upiId, bank_name: null, account_number: null, ifsc: null } };
    }
    const bankName = String(body?.bankName || '').trim().slice(0, 120);
    const accountNumber = String(body?.accountNumber || '').trim();
    const ifsc = String(body?.ifsc || '').trim().toUpperCase();
    if (!bankName) return { error: 'Bank name is required.' };
    if (!/^\d{6,18}$/.test(accountNumber)) return { error: 'Enter a valid account number.' };
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) return { error: 'Enter a valid IFSC code.' };
    return { record: { method_type: 'bank', holder_name: holderName, upi_id: null, bank_name: bankName, account_number: accountNumber, ifsc } };
}

// ── Database operations (service-role client) ────────────────────────────────

export async function getOrCreateReferralCode(supabase, user) {
    const { data: existing } = await supabase
        .from('referral_codes')
        .select('code')
        .eq('user_id', user.id)
        .maybeSingle();
    if (existing?.code) return existing.code;

    const seed = user.user_metadata?.full_name || user.email || '';
    for (let attempt = 0; attempt < 6; attempt += 1) {
        const code = buildReferralCode(attempt < 4 ? seed : '');
        const { data, error } = await supabase
            .from('referral_codes')
            .insert({ user_id: user.id, code })
            .select('code')
            .single();
        if (!error && data?.code) return data.code;
        // 23505 = unique violation: either the code is taken (retry) or a concurrent
        // request already created this user's code (re-read and return it).
        if (error?.code !== '23505') throw error;
        const { data: raced } = await supabase.from('referral_codes').select('code').eq('user_id', user.id).maybeSingle();
        if (raced?.code) return raced.code;
    }
    throw new Error('Unable to allocate a unique referral code');
}

export async function claimReferral(supabase, user, rawCode) {
    const code = normalizeReferralCode(rawCode);
    if (!code) return { claimed: false, reason: 'invalid_code' };

    const [{ data: owner }, { data: existing }, { data: settings }] = await Promise.all([
        supabase.from('referral_codes').select('user_id').eq('code', code).maybeSingle(),
        supabase.from('referrals').select('id').eq('referred_user_id', user.id).maybeSingle(),
        supabase.from('user_settings')
            .select('razorpay_payment_id,has_used_pro_intro_offer,dodo_subscription_id')
            .eq('user_id', user.id)
            .maybeSingle(),
    ]);

    const reason = referralClaimRejection({ user, settings, codeOwnerId: owner?.user_id, existingReferral: existing });
    if (reason) return { claimed: false, reason };

    const { error } = await supabase
        .from('referrals')
        .insert({ referrer_id: owner.user_id, referred_user_id: user.id, code });
    if (error) {
        if (error.code === '23505') return { claimed: false, reason: 'already_referred' };
        throw error;
    }
    return { claimed: true };
}

// Called from payment webhooks/verification. Idempotent per payment id; silently does
// nothing for users who were not referred.
export async function recordReferralCommission(supabase, { userId, paymentId, amountMinor, currency, gateway }) {
    if (!userId || !paymentId) return null;
    const cur = String(currency || '').toUpperCase();
    if (cur !== 'INR' && cur !== 'USD') return null;
    const paymentAmount = Math.round(Number(amountMinor)) / 100;
    if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) return null;

    const { data: referral } = await supabase
        .from('referrals')
        .select('id,referrer_id,first_paid_at')
        .eq('referred_user_id', userId)
        .maybeSingle();
    if (!referral) return null;

    const now = new Date();
    const row = {
        referral_id: referral.id,
        referrer_id: referral.referrer_id,
        referred_user_id: userId,
        gateway,
        payment_id: String(paymentId),
        payment_amount: paymentAmount,
        currency: cur,
        commission_rate: COMMISSION_RATE,
        commission_amount: computeCommission(paymentAmount),
        available_on: new Date(now.getTime() + HOLDING_DAYS * 24 * 60 * 60 * 1000).toISOString(),
    };

    const { error } = await supabase
        .from('referral_commissions')
        .upsert(row, { onConflict: 'payment_id', ignoreDuplicates: true });
    if (error) throw error;

    if (!referral.first_paid_at) {
        await supabase.from('referrals').update({ first_paid_at: now.toISOString() }).eq('id', referral.id).is('first_paid_at', null);
    }
    return row;
}

// Refunds void a commission that has not been paid out yet. Commissions already locked
// into a payout request or paid are left for the admin to resolve (logged for review).
export async function reverseReferralCommission(supabase, paymentId) {
    if (!paymentId) return;
    const { data } = await supabase
        .from('referral_commissions')
        .update({ status: 'reversed', reversed_at: new Date().toISOString() })
        .eq('payment_id', String(paymentId))
        .eq('status', 'pending')
        .select('id');
    if (!data?.length) {
        const { data: other } = await supabase.from('referral_commissions').select('id,status').eq('payment_id', String(paymentId)).maybeSingle();
        if (other) console.warn('[referrals] Refund on commission already', other.status, '- needs admin review:', other.id);
    }
}

function formatDate(value) {
    return value ? new Date(value).toISOString() : null;
}

export async function getReferralSummary(supabase, user) {
    const code = await getOrCreateReferralCode(supabase, user);
    const [{ data: referrals }, { data: commissions }, { data: payouts }, { data: method }] = await Promise.all([
        supabase.from('referrals').select('id,referred_user_id,created_at,first_paid_at').eq('referrer_id', user.id).order('created_at', { ascending: false }).limit(1000),
        supabase.from('referral_commissions').select('*').eq('referrer_id', user.id).order('created_at', { ascending: false }).limit(2000),
        supabase.from('referral_payouts').select('id,amount,currency,status,reference_id,created_at,processed_at,method_snapshot').eq('user_id', user.id).order('created_at', { ascending: false }).limit(200),
        supabase.from('referral_payout_methods').select('*').eq('user_id', user.id).maybeSingle(),
    ]);

    const referredIds = (referrals || []).map((row) => row.referred_user_id);
    const { data: settingsRows } = referredIds.length
        ? await supabase.from('user_settings').select('user_id,subscription_plan,subscription_status').in('user_id', referredIds)
        : { data: [] };
    const settingsById = new Map((settingsRows || []).map((row) => [row.user_id, row]));

    const referredProfiles = await Promise.all(referredIds.slice(0, 200).map(async (id) => {
        const { data } = await supabase.auth.admin.getUserById(id);
        return [id, data?.user || null];
    }));
    const profileById = new Map(referredProfiles);

    const now = Date.now();
    const commissionRows = commissions || [];
    const byReferred = new Map();
    for (const row of commissionRows) {
        const list = byReferred.get(row.referred_user_id) || [];
        list.push(row);
        byReferred.set(row.referred_user_id, list);
    }

    // Referrers see a masked identity for privacy: first name + masked email.
    const maskEmail = (email) => {
        const [local = '', domain = ''] = String(email || '').split('@');
        if (!domain) return 'Hidden';
        return `${local.slice(0, 2)}${'*'.repeat(Math.max(1, local.length - 2))}@${domain}`;
    };
    const displayName = (profile) => {
        const full = String(profile?.user_metadata?.full_name || '').trim();
        return full ? full.split(/\s+/)[0] : 'Creator';
    };

    const referredUsers = (referrals || []).map((row) => {
        const profile = profileById.get(row.referred_user_id);
        const rows = byReferred.get(row.referred_user_id) || [];
        const valid = rows.filter((c) => c.status !== 'reversed');
        const settings = settingsById.get(row.referred_user_id);
        return {
            id: row.id,
            name: displayName(profile),
            email: maskEmail(profile?.email),
            signupDate: formatDate(row.created_at),
            firstPaymentDate: formatDate(row.first_paid_at),
            plan: String(settings?.subscription_plan || '').toLowerCase() === 'pro' ? 'Pro' : 'Free',
            totalRevenue: valid.reduce((sum, c) => sum + Number(c.payment_amount), 0),
            commission: valid.reduce((sum, c) => sum + Number(c.commission_amount), 0),
            currency: rows[0]?.currency || 'INR',
            status: referredUserStatus(settings, valid.length > 0, rows.length > 0 && valid.length === 0),
        };
    });

    const nameByReferred = new Map(referredUsers.map((u, i) => [(referrals || [])[i].referred_user_id, u.name]));

    return {
        code,
        terms: { commissionRate: COMMISSION_RATE, holdingDays: HOLDING_DAYS, minimumPayout: MINIMUM_PAYOUT },
        totals: summarizeCommissions(commissionRows, now),
        referredUsers,
        commissions: commissionRows.map((row) => ({
            id: row.id,
            date: formatDate(row.created_at),
            referredUser: nameByReferred.get(row.referred_user_id) || 'Creator',
            paymentAmount: Number(row.payment_amount),
            currency: row.currency,
            commissionRate: Number(row.commission_rate),
            commissionAmount: Number(row.commission_amount),
            status: commissionDisplayStatus(row, now),
            availableOn: formatDate(row.available_on),
            paymentId: row.payment_id,
        })),
        payouts: (payouts || []).map((row) => ({
            id: row.id,
            requestedDate: formatDate(row.created_at),
            amount: Number(row.amount),
            currency: row.currency,
            payoutMethod: row.method_snapshot?.type === 'upi'
                ? `UPI • ${row.method_snapshot?.upi_id || ''}`
                : `${row.method_snapshot?.bank_name || 'Bank'} •••• ${maskAccount(row.method_snapshot?.account_number)}`,
            status: row.status === 'requested' ? 'Requested' : row.status === 'paid' ? 'Paid' : 'Rejected',
            processedDate: formatDate(row.processed_at),
            referenceId: row.reference_id || '',
        })),
        payoutMethod: publicPayoutMethod(method),
    };
}

export async function savePayoutMethod(supabase, userId, body) {
    const { record, error } = validatePayoutMethod(body);
    if (error) return { error };
    const { data, error: dbError } = await supabase
        .from('referral_payout_methods')
        .upsert({ user_id: userId, ...record, verified: false, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
        .select('*')
        .single();
    if (dbError) throw dbError;
    return { method: publicPayoutMethod(data) };
}

const PAYOUT_ERRORS = {
    NO_PAYOUT_METHOD: 'Add a payout method first.',
    PAYOUT_ALREADY_REQUESTED: 'You already have a payout request being processed.',
    BELOW_MINIMUM: 'Your withdrawable balance is below the minimum payout.',
};

export async function requestPayout(supabase, userId, rawCurrency) {
    const currency = String(rawCurrency || 'INR').toUpperCase() === 'USD' ? 'USD' : 'INR';
    const { data, error } = await supabase.rpc('request_referral_payout', {
        p_user_id: userId,
        p_currency: currency,
        p_minimum: MINIMUM_PAYOUT[currency],
    });
    if (error) {
        const key = Object.keys(PAYOUT_ERRORS).find((k) => String(error.message || '').includes(k));
        if (key) return { error: PAYOUT_ERRORS[key] };
        throw error;
    }
    return { payout: data };
}
