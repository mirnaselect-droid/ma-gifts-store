-- International checkout: charge product value online; quote shipping separately for courier collection.
-- Derived from the currently deployed secure RPC definitions to preserve product snapshots,
-- stock handling, coupons, Egypt shipping, and the existing Egypt deposit schedule.
CREATE OR REPLACE FUNCTION public.create_customer_order_secure(p_user_id uuid, p_customer_name text, p_customer_email text, p_customer_phone text, p_country text, p_city text, p_shipping_address text, p_notes text, p_payment_method text, p_items jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$;

CREATE OR REPLACE FUNCTION public.create_customer_order_with_coupon_secure(p_user_id uuid, p_customer_name text, p_customer_email text, p_customer_phone text, p_country text, p_city text, p_shipping_address text, p_notes text, p_payment_method text, p_items jsonb, p_coupon_code text, p_delivery_date date, p_use_deposit boolean, p_balance_due_date date, p_deposit_amount numeric DEFAULT NULL::numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
   v_total:=greatest(0,v_total-v_shipping); v_shipping:=0;
 end if;

 v_delivery:=coalesce(p_delivery_date,current_date+greatest(coalesce(v_min_days,3),3));
 if v_delivery<current_date+greatest(coalesce(v_min_days,3),3) then
   raise exception 'DELIVERY_DATE_TOO_SOON';
 end if;

 if v_country<>'EG' and v_use_deposit then raise exception 'DEPOSIT_NOT_ALLOWED_INTERNATIONAL'; end if;

 if v_use_deposit then
   if v_delivery<=current_date+10 then raise exception 'DEPOSIT_NOT_ALLOWED_WITHIN_10_DAYS'; end if;
   v_balance_date:=p_balance_due_date;
   if v_balance_date is null or v_balance_date<current_date or v_balance_date>v_delivery-3 then
     raise exception 'INVALID_BALANCE_DUE_DATE';
   end if;
   v_deposit:=coalesce(p_deposit_amount,0);
   if v_deposit<=0 or v_deposit>=v_total then raise exception 'INVALID_DEPOSIT_AMOUNT'; end if;
 else
   v_balance_date:=null;
   v_deposit:=0;
 end if;

 update public.orders set shipping_fee=v_shipping,total=v_total,
   estimated_delivery_date=v_delivery,delivery_scheduled_date=case when p_delivery_date is null then null else v_delivery end,
   deposit_required=v_use_deposit,deposit_percent=case when v_use_deposit then round(v_deposit/nullif(v_total,0)*100,2) else 0 end,
   deposit_amount=v_deposit,balance_due_date=v_balance_date,
   balance_due_amount=case when v_use_deposit then greatest(0,v_total-v_deposit) else 0 end,
   updated_at=now()
 where id=v_id;

 return v_order || jsonb_build_object(
   'shipping_fee',v_shipping,'total',v_total,'delivery_scheduled_date',case when p_delivery_date is null then null else v_delivery end,
   'deposit_required',v_use_deposit,'deposit_percent',case when v_use_deposit then round(v_deposit/nullif(v_total,0)*100,2) else 0 end,
   'deposit_amount',v_deposit,'balance_due_date',v_balance_date,
   'balance_due_amount',case when v_use_deposit then greatest(0,v_total-v_deposit) else 0 end,
   'payment_due_amount',case when v_use_deposit then v_deposit else v_total end
 );
end;
$function$
;

revoke all on function public.create_customer_order_secure(uuid,text,text,text,text,text,text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.create_customer_order_secure(uuid,text,text,text,text,text,text,text,text,jsonb) to service_role;
revoke all on function public.create_customer_order_with_coupon_secure(uuid,text,text,text,text,text,text,text,text,jsonb,text,date,boolean,date,numeric) from public, anon, authenticated;
grant execute on function public.create_customer_order_with_coupon_secure(uuid,text,text,text,text,text,text,text,text,jsonb,text,date,boolean,date,numeric) to service_role;
