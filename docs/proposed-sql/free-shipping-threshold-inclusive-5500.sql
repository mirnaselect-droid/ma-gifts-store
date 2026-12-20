-- PROPOSED ONLY — DO NOT APPLY without explicit approval.
-- Aligns the live free-shipping threshold with the store rule: subtotal >= 5,500 EGP.
-- Read current function first; this script aborts unless the exact old condition occurs once.
do $$
declare
  v_def text;
  v_old constant text := 'if v_subtotal>5500 and v_currency=''EGP'' and v_country_code=''EG'' then';
  v_new constant text := 'if v_subtotal>=5500 and v_currency=''EGP'' and v_country_code=''EG'' then';
begin
  select pg_get_functiondef(
    'public.create_customer_order_secure(uuid,text,text,text,text,text,text,text,text,jsonb)'::regprocedure
  ) into v_def;

  if length(v_def) - length(replace(v_def, v_old, '')) <> length(v_old) then
    raise exception 'Expected exactly one current threshold condition; aborting without change.';
  end if;

  execute replace(v_def, v_old, v_new);
end $$;
