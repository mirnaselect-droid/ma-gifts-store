-- M&A Gifts: preserve order-time product and quality details, and complete order realtime.
-- Forward-only repair migration, ordered after live migration 20261209002150.
-- This file is committed to main for review; it is NOT applied automatically.

alter table public.orders
  alter column payment_method set default 'pending_selection';

-- The live secure order function already writes product_snapshot and quality_snapshot
-- atomically as part of the order_items INSERT. Keep its implementation unchanged here.


revoke all on function public.create_customer_order_secure(uuid,text,text,text,text,text,text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.create_customer_order_secure(uuid,text,text,text,text,text,text,text,text,jsonb) to service_role;

do $migration$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'order_items'
  ) then
    alter publication supabase_realtime add table public.order_items;
  end if;
end;
$migration$;
