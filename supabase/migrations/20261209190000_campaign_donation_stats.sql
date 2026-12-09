create or replace function public.get_campaign_donation_stats(p_campaign_id uuid)
returns table (donation_count bigint, total_amount numeric)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    count(*)::bigint,
    coalesce(sum(d.amount), 0)::numeric
  from public.donations as d
  where d.campaign_id = p_campaign_id
    and d.payment_status = 'completed';
$$;

revoke all on function public.get_campaign_donation_stats(uuid) from public;
grant execute on function public.get_campaign_donation_stats(uuid) to anon, authenticated;
