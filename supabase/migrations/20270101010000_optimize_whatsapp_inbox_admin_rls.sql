-- Cache the authenticated user id once per statement in WhatsApp inbox admin policies.
-- Authorization remains limited to authenticated users present in public.store_admins.
drop policy if exists "Store admins can read WhatsApp auto reply log" on public.whatsapp_auto_reply_log;
create policy "Store admins can read WhatsApp auto reply log"
on public.whatsapp_auto_reply_log
for select to authenticated
using (exists (select 1 from public.store_admins a where a.user_id = (select auth.uid())));

drop policy if exists "Store admins can read WhatsApp conversations" on public.whatsapp_conversations;
create policy "Store admins can read WhatsApp conversations"
on public.whatsapp_conversations
for select to authenticated
using (exists (select 1 from public.store_admins a where a.user_id = (select auth.uid())));

drop policy if exists "Store admins can update WhatsApp conversations" on public.whatsapp_conversations;
create policy "Store admins can update WhatsApp conversations"
on public.whatsapp_conversations
for update to authenticated
using (exists (select 1 from public.store_admins a where a.user_id = (select auth.uid())))
with check (exists (select 1 from public.store_admins a where a.user_id = (select auth.uid())));

drop policy if exists "Store admins can read WhatsApp messages" on public.whatsapp_messages;
create policy "Store admins can read WhatsApp messages"
on public.whatsapp_messages
for select to authenticated
using (exists (select 1 from public.store_admins a where a.user_id = (select auth.uid())));
