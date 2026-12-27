create table if not exists public.owner_order_translations (
  order_id uuid primary key references public.orders(id) on delete cascade,
  source_text text not null,
  translated_text text not null,
  source_language text,
  provider text not null default 'cloudflare-workers-ai',
  model text,
  translated_at timestamptz not null default now(),
  created_by uuid not null
);

alter table public.owner_order_translations enable row level security;

revoke all on public.owner_order_translations from anon, authenticated;
grant select on public.owner_order_translations to authenticated;
grant all on public.owner_order_translations to service_role;

drop policy if exists "owner accounts read order translations" on public.owner_order_translations;
create policy "owner accounts read order translations"
on public.owner_order_translations
for select
to authenticated
using (
  (select auth.uid()) in (
    'ca25b39f-e480-461a-860b-4635ff42197e'::uuid,
    '10d5a5d4-be1f-4bb3-9882-695d452e7691'::uuid
  )
);

comment on table public.owner_order_translations is
'Arabic translations of customer-entered order notes; readable only by the two confirmed owner accounts. Writes are server-side only.';
