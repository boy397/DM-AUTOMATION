-- Dynamic admin-managed pricing & gateway plan configuration.
-- Only backend service_role may read or update this table.

create table if not exists public.billing_pricing_config (
  id text primary key default 'default',
  pro_monthly_inr integer,
  pro_annual_monthly_inr integer,
  pro_intro_inr integer,
  razorpay_monthly_plan_id text,
  razorpay_annual_plan_id text,
  razorpay_intro_offer_id text,
  pro_monthly_usd numeric(10, 2),
  pro_annual_monthly_usd numeric(10, 2),
  pro_intro_usd numeric(10, 2),
  dodo_monthly_product_id text,
  dodo_annual_product_id text,
  dodo_intro_discount_code text,
  updated_by uuid,
  updated_at timestamptz not null default now()
);

alter table public.billing_pricing_config enable row level security;

revoke all on table public.billing_pricing_config from anon, authenticated;
grant all on table public.billing_pricing_config to service_role;

