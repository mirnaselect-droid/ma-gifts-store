-- READ-ONLY live schema inventory for M&A Gifts.
-- This is an audit query, NOT a migration. Do not place it in supabase/migrations
-- and do not run it with apply_migration. It does not alter production data/schema.
select jsonb_build_object(
  'tables', (
    select jsonb_agg(jsonb_build_object(
      'table', format('%I.%I', n.nspname, c.relname),
      'rls_enabled', c.relrowsecurity,
      'rls_forced', c.relforcerowsecurity,
      'columns', (
        select jsonb_agg(jsonb_build_object(
          'name', a.attname,
          'type', format_type(a.atttypid, a.atttypmod),
          'not_null', a.attnotnull,
          'default', pg_get_expr(d.adbin, d.adrelid),
          'identity', a.attidentity,
          'generated', a.attgenerated
        ) order by a.attnum)
        from pg_attribute a
        left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
        where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
      ),
      'constraints', (
        select jsonb_agg(jsonb_build_object(
          'name', con.conname,
          'type', con.contype,
          'definition', pg_get_constraintdef(con.oid, true)
        ))
        from pg_constraint con where con.conrelid = c.oid
      ),
      'indexes', (
        select jsonb_agg(pg_get_indexdef(i.indexrelid))
        from pg_index i where i.indrelid = c.oid
      )
    ))
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p')
  ),
  'policies', (
    select jsonb_agg(jsonb_build_object(
      'table', tablename, 'name', policyname, 'command', cmd,
      'roles', roles, 'using', qual, 'check', with_check
    ))
    from pg_policies where schemaname = 'public'
  ),
  'triggers', (
    select jsonb_agg(jsonb_build_object(
      'table', event_object_table, 'name', trigger_name,
      'definition', action_statement, 'timing', action_timing,
      'event', event_manipulation
    ))
    from information_schema.triggers where trigger_schema = 'public'
  ),
  'functions', (
    select jsonb_agg(jsonb_build_object(
      'name', p.proname, 'definition', pg_get_functiondef(p.oid)
    ))
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f'
  )
) as live_schema_inventory;
