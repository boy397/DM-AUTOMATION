-- Refer & Earn program: codes, attributions, commissions, payout methods, payouts.
--
-- Access model matches user_settings: the browser never touches these tables. All reads
-- and writes go through the service-role API (api/me.js referral actions, api/billing.js
-- webhooks, api/admin.js). RLS is enabled with no policies and client grants are revoked.

create table if not exists public.referral_codes (
    user_id uuid primary key references auth.users(id) on delete cascade,
    code text not null unique check (code ~ '^[A-Z0-9]{4,32}$'),
    created_at timestamptz not null default now()
);

-- One row per referred user: a user can only ever be referred once.
create table if not exists public.referrals (
    id uuid primary key default gen_random_uuid(),
    referrer_id uuid not null references auth.users(id) on delete cascade,
    referred_user_id uuid not null unique references auth.users(id) on delete cascade,
    code text not null,
    created_at timestamptz not null default now(),
    first_paid_at timestamptz,
    check (referrer_id <> referred_user_id)
);
create index if not exists referrals_referrer_idx on public.referrals (referrer_id, created_at desc);

create table if not exists public.referral_payout_methods (
    user_id uuid primary key references auth.users(id) on delete cascade,
    method_type text not null check (method_type in ('upi', 'bank')),
    holder_name text not null,
    upi_id text,
    bank_name text,
    account_number text,
    ifsc text,
    verified boolean not null default false,
    updated_at timestamptz not null default now()
);

create table if not exists public.referral_payouts (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id) on delete cascade,
    amount numeric(12, 2) not null check (amount > 0),
    currency text not null check (currency in ('INR', 'USD')),
    method_snapshot jsonb not null,
    status text not null default 'requested' check (status in ('requested', 'paid', 'rejected')),
    reference_id text,
    admin_note text,
    created_at timestamptz not null default now(),
    processed_at timestamptz,
    processed_by uuid references auth.users(id) on delete set null
);
create index if not exists referral_payouts_user_idx on public.referral_payouts (user_id, created_at desc);
create index if not exists referral_payouts_status_idx on public.referral_payouts (status, created_at desc);

-- One commission per gateway payment (payment_id unique => webhook retries are no-ops).
-- Lifecycle: pending (holding period) -> in_payout (locked by a payout request) -> paid.
-- 'withdrawable' is derived at read time: status = 'pending' and available_on <= now().
create table if not exists public.referral_commissions (
    id uuid primary key default gen_random_uuid(),
    referral_id uuid not null references public.referrals(id) on delete cascade,
    referrer_id uuid not null references auth.users(id) on delete cascade,
    referred_user_id uuid not null references auth.users(id) on delete cascade,
    gateway text not null check (gateway in ('razorpay', 'dodo')),
    payment_id text not null unique,
    payment_amount numeric(12, 2) not null check (payment_amount >= 0),
    currency text not null check (currency in ('INR', 'USD')),
    commission_rate numeric(5, 2) not null,
    commission_amount numeric(12, 2) not null check (commission_amount >= 0),
    status text not null default 'pending' check (status in ('pending', 'in_payout', 'paid', 'reversed')),
    available_on timestamptz not null,
    payout_id uuid references public.referral_payouts(id) on delete set null,
    created_at timestamptz not null default now(),
    reversed_at timestamptz
);
create index if not exists referral_commissions_referrer_idx on public.referral_commissions (referrer_id, created_at desc);
create index if not exists referral_commissions_payout_idx on public.referral_commissions (payout_id);

alter table public.referral_codes enable row level security;
alter table public.referrals enable row level security;
alter table public.referral_payout_methods enable row level security;
alter table public.referral_payouts enable row level security;
alter table public.referral_commissions enable row level security;

revoke all privileges on table public.referral_codes from anon, authenticated;
revoke all privileges on table public.referrals from anon, authenticated;
revoke all privileges on table public.referral_payout_methods from anon, authenticated;
revoke all privileges on table public.referral_payouts from anon, authenticated;
revoke all privileges on table public.referral_commissions from anon, authenticated;

-- Atomically turns every withdrawable commission of one currency into a single payout
-- request. Row locks (FOR UPDATE) make two concurrent requests unable to claim the same
-- commission, so a balance can never be paid out twice.
create or replace function public.request_referral_payout(
    p_user_id uuid,
    p_currency text,
    p_minimum numeric
)
returns public.referral_payouts
language plpgsql
security definer
set search_path = public
as $$
declare
    v_method public.referral_payout_methods;
    v_total numeric(12, 2);
    v_payout public.referral_payouts;
begin
    select * into v_method from public.referral_payout_methods where user_id = p_user_id;
    if not found then
        raise exception 'NO_PAYOUT_METHOD';
    end if;

    if exists (
        select 1 from public.referral_payouts
        where user_id = p_user_id and currency = p_currency and status = 'requested'
    ) then
        raise exception 'PAYOUT_ALREADY_REQUESTED';
    end if;

    perform 1 from public.referral_commissions
    where referrer_id = p_user_id and currency = p_currency
      and status = 'pending' and available_on <= now()
    for update;

    select coalesce(sum(commission_amount), 0) into v_total
    from public.referral_commissions
    where referrer_id = p_user_id and currency = p_currency
      and status = 'pending' and available_on <= now();

    if v_total < p_minimum or v_total <= 0 then
        raise exception 'BELOW_MINIMUM';
    end if;

    insert into public.referral_payouts (user_id, amount, currency, method_snapshot)
    values (
        p_user_id,
        v_total,
        p_currency,
        jsonb_build_object(
            'type', v_method.method_type,
            'holder_name', v_method.holder_name,
            'upi_id', v_method.upi_id,
            'bank_name', v_method.bank_name,
            'account_number', v_method.account_number,
            'ifsc', v_method.ifsc
        )
    )
    returning * into v_payout;

    update public.referral_commissions
    set status = 'in_payout', payout_id = v_payout.id
    where referrer_id = p_user_id and currency = p_currency
      and status = 'pending' and available_on <= now();

    return v_payout;
end;
$$;

-- Admin settles a payout: 'paid' finalises its commissions, 'rejected' releases them
-- back to withdrawable so the referrer can request again.
create or replace function public.settle_referral_payout(
    p_payout_id uuid,
    p_status text,
    p_admin_id uuid,
    p_reference text,
    p_note text
)
returns public.referral_payouts
language plpgsql
security definer
set search_path = public
as $$
declare
    v_payout public.referral_payouts;
begin
    if p_status not in ('paid', 'rejected') then
        raise exception 'INVALID_STATUS';
    end if;

    select * into v_payout from public.referral_payouts where id = p_payout_id for update;
    if not found then
        raise exception 'PAYOUT_NOT_FOUND';
    end if;
    if v_payout.status <> 'requested' then
        raise exception 'PAYOUT_ALREADY_SETTLED';
    end if;

    update public.referral_payouts
    set status = p_status,
        reference_id = nullif(p_reference, ''),
        admin_note = nullif(p_note, ''),
        processed_at = now(),
        processed_by = p_admin_id
    where id = p_payout_id
    returning * into v_payout;

    if p_status = 'paid' then
        update public.referral_commissions set status = 'paid'
        where payout_id = p_payout_id and status = 'in_payout';
    else
        update public.referral_commissions set status = 'pending', payout_id = null
        where payout_id = p_payout_id and status = 'in_payout';
    end if;

    return v_payout;
end;
$$;

revoke all on function public.request_referral_payout(uuid, text, numeric) from public, anon, authenticated;
grant execute on function public.request_referral_payout(uuid, text, numeric) to service_role;
revoke all on function public.settle_referral_payout(uuid, text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.settle_referral_payout(uuid, text, uuid, text, text) to service_role;
