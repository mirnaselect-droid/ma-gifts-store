# Supabase / GitHub migration drift audit

Date: 2026-12-20

## Scope and safety

This is a read-only comparison of the live Supabase migration ledger and the repository migration directory. No SQL migration was applied, no database object or data was changed, and no production deployment was triggered.

## Observed counts

- Supabase migration ledger: 27 entries.
- GitHub `main` `supabase/migrations` directory: 15 SQL files.
- The branch `sync/supabase-migrations-2026-12-20` was created from `main` and initially contains the same tree as `main`.

## Why the counts do not establish equivalence

Several migration basenames appear with different timestamps between the live ledger and the repository. Other entries exist only in the live ledger or only in the repository. A filename-only reconciliation would therefore risk marking unapplied SQL as applied, replaying DDL, or inventing migration history.

## Safe next step

Recover the exact SQL source for each applied migration from version control history or a trusted backup, then compare its content and effects against the live schema. Only after that should the repository ledger be reconciled. Do not run the missing files against the live database as part of this documentation task.

## Explicitly untouched

- Supabase schema, migration ledger, data, RLS policies, functions, and secrets.
- Storefront, owner dashboard, APK, and published sites.
- Prices, orders, payments, customer data.
- Make scenarios and WhatsApp templates.
- Leaked Password Protection setting.

## Status

This document records the verified drift; it does not claim that the migration histories are synchronized.