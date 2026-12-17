alter table public.orders
  add column if not exists delivery_scheduled_date date,
  add column if not exists deposit_required boolean not null default false,
  add column if not exists deposit_percent numeric(5,2) not null default 0,
  add column if not exists deposit_amount numeric(12,2) not null default 0,
  add column if not exists balance_due_date date,
  add column if not exists balance_due_amount numeric(12,2) not null default 0,
  add column if not exists payment_amount_submitted numeric(12,2),
  add column if not exists payment_amount_confirmed numeric(12,2) not null default 0;

alter table public.orders drop constraint if exists orders_payment_status_check;
alter table public.orders add constraint orders_payment_status_check check (payment_status = any (array['unpaid','pending','partially_paid','paid','refunded']::text[]));

create or replace function public.create_customer_order_with_coupon_secure(
 p_user_id uuid,p_customer_name text,p_customer_email text,p_customer_phone text,
 p_country text,p_city text,p_shipping_address text,p_notes text,p_payment_method text,
 p_items jsonb,p_coupon_code text,p_delivery_date date,p_use_deposit boolean,p_balance_due_date date
) returns jsonb
language plpgsql security definer set search_path to 'public','pg_temp' as $function$
declare
 v_order jsonb; v_id uuid; v_total numeric; v_subtotal numeric; v_shipping numeric;
 v_currency text; v_country text; v_min_days integer; v_delivery date;
 v_deposit numeric:=0; v_balance_date date; v_use_deposit boolean:=coalesce(p_use_deposit,false);
begin
 v_order:=public.create_customer_order_with_coupon_secure(
  p_user_id,p_customer_name,p_customer_email,p_customer_phone,p_country,p_city,
  p_shipping_address,p_notes,p_payment_method,p_items,p_coupon_code
 );
 v_id:=(v_order->>'id')::uuid;
 select total,subtotal,shipping_fee,currency,country_code,delivery_min_days
 into v_total,v_subtotal,v_shipping,v_currency,v_country,v_min_days
 from public.orders where id=v_id for update;

 if upper(v_currency)='EGP' and v_country='EG' and v_subtotal>=5500 and v_shipping>0 then
   v_total:=greatest(0,v_total-v_shipping);
   v_shipping:=0;
 end if;

 v_delivery:=coalesce(p_delivery_date,current_date+greatest(coalesce(v_min_days,3),3));
 if v_delivery<current_date+greatest(coalesce(v_min_days,3),3) then
   raise exception 'DELIVERY_DATE_TOO_SOON';
 end if;

 if v_use_deposit then
   if v_delivery<=current_date+7 then raise exception 'DEPOSIT_NOT_ALLOWED_FOR_NEAR_DELIVERY'; end if;
   v_balance_date:=p_balance_due_date;
   if v_balance_date is null or v_balance_date<current_date or v_balance_date>v_delivery-3 then
     raise exception 'INVALID_BALANCE_DUE_DATE';
   end if;
   v_deposit:=round(v_total*0.40,2);
   if v_deposit<=0 or v_deposit>=v_total then raise exception 'INVALID_DEPOSIT_AMOUNT'; end if;
 else
   v_balance_date:=null;
 end if;

 update public.orders set shipping_fee=v_shipping,total=v_total,
   estimated_delivery_date=v_delivery,delivery_scheduled_date=v_delivery,
   deposit_required=v_use_deposit,deposit_percent=case when v_use_deposit then 40 else 0 end,
   deposit_amount=v_deposit,balance_due_date=v_balance_date,
   balance_due_amount=case when v_use_deposit then greatest(0,v_total-v_deposit) else 0 end,
   updated_at=now()
 where id=v_id;

 return v_order || jsonb_build_object(
   'shipping_fee',v_shipping,'total',v_total,'delivery_scheduled_date',v_delivery,
   'deposit_required',v_use_deposit,'deposit_percent',case when v_use_deposit then 40 else 0 end,
   'deposit_amount',v_deposit,'balance_due_date',v_balance_date,
   'balance_due_amount',case when v_use_deposit then greatest(0,v_total-v_deposit) else 0 end,
   'payment_due_amount',case when v_use_deposit then v_deposit else v_total end
 );
end;
$function$;

revoke all on function public.create_customer_order_with_coupon_secure(uuid,text,text,text,text,text,text,text,text,jsonb,text,date,boolean,date) from public, anon, authenticated;
grant execute on function public.create_customer_order_with_coupon_secure(uuid,text,text,text,text,text,text,text,text,jsonb,text,date,boolean,date) to service_role;
