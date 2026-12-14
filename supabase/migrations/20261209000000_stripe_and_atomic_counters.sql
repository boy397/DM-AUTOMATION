-- Adds Dodo Payments USD subscription columns and atomic counter increment RPC.

alter table public.user_settings
    add column if not exists payment_gateway text default 'razorpay',
    add column if not exists dodo_customer_id text,
    add column if not exists dodo_subscription_id text;

create or replace function public.increment_user_counters(
    p_user_id uuid,
    p_dms int default 0,
    p_links int default 0,
    p_dms_today int default 0,
    p_public_replies int default 0,
    p_failed int default 0
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
    update public.user_settings
    set
        total_dms_sent = coalesce(total_dms_sent, 0) + p_dms,
        total_links_sent = coalesce(total_links_sent, 0) + p_links,
        dms_sent_today = coalesce(dms_sent_today, 0) + p_dms_today,
        total_public_replies = coalesce(total_public_replies, 0) + p_public_replies,
        failed_dms = coalesce(failed_dms, 0) + p_failed,
        updated_at = now()
    where user_id = p_user_id;
end;
$$;

revoke all on function public.increment_user_counters(uuid, int, int, int, int, int) from public, anon, authenticated;
grant execute on function public.increment_user_counters(uuid, int, int, int, int, int) to service_role;

