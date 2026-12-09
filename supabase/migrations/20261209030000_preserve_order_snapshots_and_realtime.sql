-- M&A Gifts: preserve order-time product and quality details, and complete order realtime.
-- Forward-only repair migration, ordered after live migration 20261209002150.
-- This file is committed to main for review; it is NOT applied automatically.

alter table public.orders
  alter column payment_method set default 'pending_selection';

CREATE OR REPLACE FUNCTION public.create_customer_order_secure(p_user_id uuid, p_customer_name text, p_customer_email text, p_customer_phone text, p_country text, p_city text, p_shipping_address text, p_notes text, p_payment_method text, p_items jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
 v_order_id uuid; v_order_number text; v_subtotal numeric:=0; v_currency text:=null;
 v_product record; v_item jsonb; v_product_id uuid; v_quantity integer; v_quality text;
 v_quality_option jsonb; v_currency_price jsonb; v_unit_price numeric; v_line_total numeric; v_shipping_fee numeric:=0;
 v_shipping_config jsonb; v_countries jsonb; v_country_code text; v_country_config jsonb;
 v_area text; v_area_config jsonb; v_fee_currency text; v_min_days integer:=3; v_max_days integer:=7;
 v_free_shipping boolean:=true;
begin
 if p_user_id is null then raise exception 'AUTH_REQUIRED'; end if;
 if coalesce(length(trim(p_customer_name)),0)<2 or length(p_customer_name)>160 then raise exception 'INVALID_CUSTOMER_NAME'; end if;
 if coalesce(length(trim(p_customer_phone)),0)<6 or length(p_customer_phone)>40 then raise exception 'INVALID_PHONE'; end if;
 if coalesce(length(trim(p_country)),0)<2 or length(p_country)>100 then raise exception 'INVALID_COUNTRY'; end if;
 if coalesce(length(trim(p_city)),0)<2 or length(p_city)>120 then raise exception 'INVALID_CITY'; end if;
 if coalesce(length(trim(p_shipping_address)),0)<5 or length(p_shipping_address)>1000 then raise exception 'INVALID_ADDRESS'; end if;
 if p_payment_method not in ('pending_selection','wallets','instapay','bank_cards','bank_transfer') then raise exception 'INVALID_PAYMENT_METHOD'; end if;
 if jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)=0 or jsonb_array_length(p_items)>50 then raise exception 'INVALID_CART'; end if;
 select value into v_shipping_config from public.store_settings where key='shipping';
 if coalesce((v_shipping_config->>'configured')::boolean,false) is not true then raise exception 'SHIPPING_NOT_CONFIGURED'; end if;
 v_country_code:=case upper(trim(p_country))
  when 'EG' then 'EG' when 'مصر' then 'EG' when 'SA' then 'SA' when 'السعودية' then 'SA'
  when 'AE' then 'AE' when 'الإمارات' then 'AE' when 'KW' then 'KW' when 'الكويت' then 'KW'
  when 'LY' then 'LY' when 'ليبيا' then 'LY' else null end;
 if v_country_code is null then raise exception 'INVALID_COUNTRY'; end if;
 v_countries:=v_shipping_config->'countries'; v_country_config:=v_countries->v_country_code;
 if v_country_config is null or coalesce((v_country_config->>'enabled')::boolean,true) is false then raise exception 'COUNTRY_UNAVAILABLE'; end if;
 v_area:=btrim(split_part(p_city,' - ',1)); v_area_config:=v_country_config->'areas'->v_area;
 if v_area_config is null or coalesce((v_area_config->>'enabled')::boolean,true) is false then raise exception 'INVALID_SHIPPING_GOVERNORATE'; end if;
 v_shipping_fee:=nullif(v_area_config->>'fee','')::numeric;
 v_fee_currency:=upper(coalesce(v_area_config->>'currency',v_country_config->>'currency'));
 v_min_days:=greatest(0,least(60,coalesce((v_area_config->>'min_days')::integer,3)));
 v_max_days:=greatest(v_min_days,least(90,coalesce((v_area_config->>'max_days')::integer,7)));
 if v_shipping_fee is null or v_shipping_fee<0 or v_fee_currency is null then raise exception 'INVALID_SHIPPING_GOVERNORATE'; end if;
 v_currency:=v_fee_currency;
 insert into public.orders(user_id,status,customer_name,customer_email,customer_phone,country_code,city,shipping_address,notes,subtotal,shipping_fee,total,currency,payment_method,payment_status,delivery_min_days,delivery_max_days,estimated_delivery_date)
 values(p_user_id,'pending',trim(p_customer_name),nullif(trim(p_customer_email),''),trim(p_customer_phone),v_country_code,trim(p_city),trim(p_shipping_address),nullif(left(coalesce(p_notes,''),1000),''),0,v_shipping_fee,v_shipping_fee,v_currency,p_payment_method,'unpaid',v_min_days,v_max_days,current_date+v_max_days)
 returning id,order_number into v_order_id,v_order_number;
 for v_item in select value from jsonb_array_elements(p_items) loop
  begin
   v_product_id:=coalesce(v_item->>'product_id',v_item->>'id')::uuid;
   v_quantity:=coalesce(v_item->>'quantity',v_item->>'qty')::integer;
   v_quality:=nullif(trim(coalesce(v_item->>'quality','')),'');
  exception when others then raise exception 'INVALID_CART_ITEM'; end;
  if v_product_id is null then raise exception 'INVALID_CART_ITEM'; end if;
  if v_quantity is null or v_quantity<1 or v_quantity>20 then raise exception 'INVALID_QUANTITY'; end if;
  select id,name_ar,name_en,description_ar,description_en,price,currency,stock_quantity,images,track_inventory,translations into v_product
   from public.products where id=v_product_id and is_active=true for update;
  if not found then raise exception 'PRODUCT_UNAVAILABLE'; end if;
  if coalesce(v_product.track_inventory,false) and v_product.stock_quantity<v_quantity then raise exception 'OUT_OF_STOCK:%',v_product.name_ar; end if;
  if v_quality is not null then
   v_quality_option:=coalesce(v_product.translations->'quality_options'->v_quality,'{}'::jsonb);
   if coalesce((v_quality_option->>'enabled')::boolean,false) is not true then raise exception 'INVALID_PRODUCT_QUALITY'; end if;
   v_currency_price:=coalesce(v_quality_option->'currency_prices'->v_currency,'{}'::jsonb);
   if coalesce(nullif(v_currency_price->>'min','')::numeric,0)>0
    and coalesce(nullif(v_currency_price->>'max','')::numeric,0)>=coalesce(nullif(v_currency_price->>'min','')::numeric,0) then
    v_unit_price:=(v_currency_price->>'min')::numeric;
   elsif upper(coalesce(v_product.currency,'EGP'))=v_currency
    and coalesce(nullif(v_quality_option->>'min','')::numeric,0)>0
    and coalesce(nullif(v_quality_option->>'max','')::numeric,0)>=coalesce(nullif(v_quality_option->>'min','')::numeric,0) then
    v_unit_price:=(v_quality_option->>'min')::numeric;
   else raise exception 'COUNTRY_CURRENCY_MISMATCH'; end if;
  else
   v_currency_price:=coalesce(v_product.translations->'currency_prices'->v_currency,'{}'::jsonb);
   if coalesce(nullif(v_currency_price->>'min','')::numeric,0)>0
    and coalesce(nullif(v_currency_price->>'max','')::numeric,0)>=coalesce(nullif(v_currency_price->>'min','')::numeric,0) then
    v_unit_price:=(v_currency_price->>'min')::numeric;
   elsif upper(coalesce(v_product.currency,'EGP'))=v_currency then
    v_unit_price:=v_product.price;
   else raise exception 'COUNTRY_CURRENCY_MISMATCH'; end if;
  end if;
  if lower(coalesce(v_quality,'')) not in ('original','mirror') then v_free_shipping:=false; end if;
  v_line_total:=v_unit_price*v_quantity; v_subtotal:=v_subtotal+v_line_total;
  if coalesce(v_product.track_inventory,false) then update public.products set stock_quantity=stock_quantity-v_quantity,updated_at=now() where id=v_product.id; end if;
  insert into public.order_items(
   order_id,product_id,product_name,product_image,unit_price,quantity,line_total,
   quality,quality_snapshot,product_snapshot
  ) values(
   v_order_id,v_product.id,
   v_product.name_ar||case when v_quality is null then '' else ' · '||v_quality end,
   v_product.images[1],v_unit_price,v_quantity,v_line_total,
   v_quality,
   case when v_quality is null then null else jsonb_build_object(
    'tier',v_quality,'details',v_quality_option,'currency',v_currency,'unit_price',v_unit_price
   ) end,
   jsonb_build_object(
    'id',v_product.id,'name_ar',v_product.name_ar,'name_en',v_product.name_en,
    'description_ar',v_product.description_ar,'description_en',v_product.description_en,
    'images',coalesce(to_jsonb(v_product.images),'[]'::jsonb),
    'translations',coalesce(v_product.translations,'{}'::jsonb),
    'selected_quality',v_quality,'unit_price',v_unit_price,'currency',v_currency
   )
  );
 end loop;
 if v_currency is null then raise exception 'INVALID_CART'; end if;
 if v_subtotal>5500 and v_currency='EGP' and v_country_code='EG' then v_free_shipping:=true; end if;
 if v_free_shipping then v_shipping_fee:=0; end if;
 update public.orders set subtotal=v_subtotal,shipping_fee=v_shipping_fee,total=v_subtotal+v_shipping_fee,currency=v_currency,updated_at=now() where id=v_order_id;
 return jsonb_build_object('id',v_order_id,'order_number',v_order_number,'subtotal',v_subtotal,'shipping_fee',v_shipping_fee,'total',v_subtotal+v_shipping_fee,'currency',v_currency,'status','pending','payment_status','unpaid','delivery_min_days',v_min_days,'delivery_max_days',v_max_days);
end;
$function$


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
