create table if not exists public.store_coupons (
 id uuid primary key default gen_random_uuid(), code text not null unique, description text,
 discount_type text not null check(discount_type in ('percent','fixed')),
 discount_value numeric(12,2) not null check(discount_value>0), currency text,
 minimum_order numeric(12,2) not null default 0 check(minimum_order>=0),
 usage_limit integer check(usage_limit is null or usage_limit>0),
 usage_count integer not null default 0 check(usage_count>=0),
 starts_at timestamptz, ends_at timestamptz, is_active boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(discount_type<>'percent' or discount_value<=100),
 check(ends_at is null or starts_at is null or ends_at>starts_at)
);
alter table public.orders add column if not exists discount_amount numeric(12,2) not null default 0 check(discount_amount>=0);
alter table public.orders add column if not exists coupon_code text;
create table if not exists public.product_reviews (
 id uuid primary key default gen_random_uuid(),
 product_id uuid not null references public.products(id) on delete cascade,
 order_id uuid not null references public.orders(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 rating smallint not null check(rating between 1 and 5),
 title text, body text not null check(length(trim(body)) between 5 and 2000),
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(product_id,order_id,user_id)
);
create index if not exists product_reviews_product_status_idx on public.product_reviews(product_id,status,created_at desc);
create index if not exists product_reviews_user_idx on public.product_reviews(user_id,created_at desc);
alter table public.store_coupons enable row level security;
alter table public.product_reviews enable row level security;
create policy "Store admins manage coupons" on public.store_coupons for all to authenticated
 using (exists(select 1 from public.store_admins a where a.user_id=(select auth.uid())))
 with check (exists(select 1 from public.store_admins a where a.user_id=(select auth.uid())));
create policy "Approved reviews are public" on public.product_reviews for select to anon,authenticated using (status='approved');
create policy "Customers see their own reviews" on public.product_reviews for select to authenticated using (user_id=(select auth.uid()));
create policy "Store admins read all reviews" on public.product_reviews for select to authenticated using (exists(select 1 from public.store_admins a where a.user_id=(select auth.uid())));
create policy "Store admins read all reviews" on public.product_reviews for select to authenticated using (exists(select 1 from public.store_admins a where a.user_id=(select auth.uid())));
create policy "Verified delivered customers can review" on public.product_reviews for insert to authenticated
 with check (user_id=(select auth.uid()) and status='pending'
  and exists(select 1 from public.orders o where o.id=product_reviews.order_id and o.user_id=(select auth.uid()) and o.status='delivered')
  and exists(select 1 from public.order_items oi where oi.order_id=product_reviews.order_id and oi.product_id=product_reviews.product_id));
create policy "Store admins moderate reviews" on public.product_reviews for update to authenticated
 using (exists(select 1 from public.store_admins a where a.user_id=(select auth.uid())))
 with check (exists(select 1 from public.store_admins a where a.user_id=(select auth.uid())));
grant select on public.product_reviews to anon,authenticated;
grant insert,update on public.product_reviews to authenticated;
grant select,insert,update,delete on public.store_coupons to authenticated;
create or replace function public.validate_store_coupon(p_code text,p_currency text,p_subtotal numeric)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare c public.store_coupons%rowtype; d numeric;
begin
 if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
 select * into c from public.store_coupons where upper(code)=upper(trim(p_code)) and is_active
  and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>now())
  and (usage_limit is null or usage_count<usage_limit)
  and (currency is null or upper(currency)=upper(p_currency));
 if not found then raise exception 'COUPON_INVALID'; end if;
 if p_subtotal<coalesce(c.minimum_order,0) then raise exception 'COUPON_MINIMUM_NOT_MET'; end if;
 d:=case when c.discount_type='percent' then round(p_subtotal*least(c.discount_value,100)/100,2) else least(p_subtotal,c.discount_value) end;
 return jsonb_build_object('valid',true,'code',upper(c.code),'discount',d,'currency',upper(coalesce(c.currency,p_currency)));
end; $$;
revoke all on function public.validate_store_coupon(text,text,numeric) from public,anon;
grant execute on function public.validate_store_coupon(text,text,numeric) to authenticated;
create or replace function public.create_customer_order_with_coupon_secure(
 p_user_id uuid,p_customer_name text,p_customer_email text,p_customer_phone text,p_country text,p_city text,p_shipping_address text,p_notes text,p_payment_method text,p_items jsonb,p_coupon_code text default null
) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_order jsonb; v_id uuid; c public.store_coupons%rowtype; v_discount numeric:=0; v_subtotal numeric; v_currency text; v_shipping numeric; v_total numeric;
begin
 v_order:=public.create_customer_order_secure(p_user_id,p_customer_name,p_customer_email,p_customer_phone,p_country,p_city,p_shipping_address,p_notes,p_payment_method,p_items);
 v_id:=(v_order->>'id')::uuid;
 if nullif(trim(coalesce(p_coupon_code,'')),'') is not null then
  select * into c from public.store_coupons where upper(code)=upper(trim(p_coupon_code)) and is_active
   and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>now())
   and (usage_limit is null or usage_count<usage_limit)
   and (currency is null or upper(currency)=upper(v_order->>'currency')) for update;
  if not found then raise exception 'COUPON_INVALID'; end if;
  v_subtotal:=(v_order->>'subtotal')::numeric;
  if v_subtotal<coalesce(c.minimum_order,0) then raise exception 'COUPON_MINIMUM_NOT_MET'; end if;
  v_discount:=case when c.discount_type='percent' then round(v_subtotal*least(c.discount_value,100)/100,2) else least(v_subtotal,c.discount_value) end;
  update public.store_coupons set usage_count=usage_count+1,updated_at=now() where id=c.id;
 end if;
 update public.orders set discount_amount=v_discount,coupon_code=case when v_discount>0 then upper(trim(p_coupon_code)) else null end,
  total=greatest(0,total-v_discount),updated_at=now() where id=v_id
  returning subtotal,shipping_fee,total,currency into v_subtotal,v_shipping,v_total,v_currency;
 return v_order||jsonb_build_object('discount_amount',v_discount,'coupon_code',case when v_discount>0 then upper(trim(p_coupon_code)) else null end,'subtotal',v_subtotal,'shipping_fee',v_shipping,'total',v_total,'currency',v_currency);
end; $$;
revoke all on function public.create_customer_order_with_coupon_secure(uuid,text,text,text,text,text,text,text,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.create_customer_order_with_coupon_secure(uuid,text,text,text,text,text,text,text,text,jsonb,text) to service_role;
