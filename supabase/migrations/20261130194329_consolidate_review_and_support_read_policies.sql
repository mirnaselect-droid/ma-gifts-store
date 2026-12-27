-- Consolidate overlapping SELECT policies without changing who can read rows.
-- Anonymous visitors can read approved reviews; signed-in customers can also
-- read their own reviews, and the store owner can moderate/read all reviews.
drop policy if exists "Approved reviews are public" on public.product_reviews;
drop policy if exists "Customers see their own reviews" on public.product_reviews;
drop policy if exists "Store admins read all reviews" on public.product_reviews;

create policy "Reviews visible to customers and admins"
on public.product_reviews
for select
to anon, authenticated
using (
  status = 'approved'
  or (
    (select auth.uid()) is not null
    and (
      user_id = (select auth.uid())
      or exists (
        select 1
        from public.store_admins a
        where a.user_id = (select auth.uid())
      )
    )
  )
);

-- A conversation is visible to its customer and to the store owner.
drop policy if exists "admins read all support conversations" on public.support_conversations;
drop policy if exists "customers read own support conversations" on public.support_conversations;

create policy "Conversation owners and admins read conversations"
on public.support_conversations
for select
to authenticated
using (
  user_id = (select auth.uid())
  or exists (
    select 1
    from public.store_admins a
    where a.user_id = (select auth.uid())
  )
);
