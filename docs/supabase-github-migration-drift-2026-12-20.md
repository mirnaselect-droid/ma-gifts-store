# Supabase / GitHub migration drift audit

Date: 2026-12-20

## Verified comparison

Live Supabase migration ledger: **27 records**.
GitHub `main` `supabase/migrations`: **15 SQL files**.

Classification by filename:
- **8 exact version + name matches**.
- **4 same migration names with different version prefixes**:
  - `made_to_order_inventory`: live `20261121030836`, repo `20261121030000`.
  - `product_quality_pricing`: live `20261124042918`, repo `20261124060000`.
  - `add_support_messages_sender_index`: live `20261130192424`, repo `20261130190000`.
  - `preserve_order_snapshots_and_realtime`: live `20261209012345`, repo `20261209030000`.
- **3 repository-only files** (no same-name live ledger record):
  - `20261124070000_governorate_shipping_fees.sql`
  - `20261124071000_free_shipping_rules.sql`
  - `20261219230000_add_custom_gift_product_categories.sql`
- **15 live-only records** (no same-name file in the current repository directory):
  - `20261120010618 initial_ma_gifts_store_schema`
  - `20261120034734 create_owner_managed_store_media_bucket`
  - `20261121023505 secure_customer_order_creation`
  - `20261124051017 free_shipping_original_mirror_only`
  - `20261128224438 secure_order_and_payment_stage`
  - `20261128225452 index_categories_parent_id`
  - `20261128225639 restore_stock_on_order_cancel`
  - `20261129010211 add_secure_customer_support_inbox`
  - `20261129032632 add_order_delivery_tracking_fields`
  - `20261129032924 default_gift_delivery_tracking`
  - `20261129033327 governorate_delivery_days_and_business_day_estimate`
  - `20261209000752 secure_payment_receipt_uploads_and_quality_snapshots`
  - `20261209001021 store_order_product_detail_snapshots`
  - `20261209002150 enable_order_realtime_notifications`
  - `20261213224323 scheduled_deposit_and_shipping_threshold`

The counts reconcile: 8 exact + 4 timestamp variants + 3 repository-only = 15 files; 8 exact + 4 timestamp variants + 15 live-only = 27 live records.

## Important source-level warnings

The repository's existing `docs/database-migration-reconciliation.md` documents that the current `product_quality_pricing` file is not a trustworthy reconstruction of the live migration with that name; its SQL substantially repeats made-to-order inventory/order-creation logic. Do not treat filename similarity as proof of equivalent SQL.

That existing reconciliation document also records that the live `20261209012345 preserve_order_snapshots_and_realtime` is already applied, while the differently named/versioned repository file `20261209030000_preserve_order_snapshots_and_realtime.sql` is a forward-only pending review file. Do not apply it again or repair the ledger based on names alone.

The repository reconciliation notes also state that no exact source was found in the previously checked branches/path history for the missing live migration filenames. This audit does not claim that all possible external backups have been exhausted.

## Additional recovery-source check — 2026-12-20

A repository-wide GitHub Actions artifact listing returned **7 artifacts**. All 7 are named `ma-gifts-four-android-debug-apks` and belong to the `feat/four-android-apks` workflow runs. No database dump, schema export, migration bundle, or SQL recovery artifact is present in the available Actions artifact list. These APK artifacts are unrelated to migration recovery and were not downloaded or modified. This check narrows the available GitHub recovery sources; it does not prove that no external backup exists.

## Verified live-catalog comparison — 2026-12-20

A fresh read-only comparison returned **27 remote migration records** and **15 SQL files on `main`**. Exact matching by migration version found 8 matching versions and 19 remote records without an exact-version file. Some local files have similar names but different timestamps; they are not treated as equivalent without reviewing their SQL content and intended effects.

The live database catalog was also inspected read-only: public table columns, defaults, constraints, indexes, RLS flags, policies, triggers, and public function definitions. A reusable read-only inventory query was added at `supabase/audit/live-schema-inventory.sql`. This file is deliberately outside `supabase/migrations` and does not change the database.

**No placeholder or empty migration files were created.** Doing so would make the counts look equal while falsely claiming the original schema changes are represented. No production migration was applied and no migration-history rows were deleted or repaired.

The next legitimate reconciliation step is to reconstruct reviewed migration SQL from the live catalog and verified application behavior, clearly marking any reconstructed baseline as such; historical migration sequence cannot be recovered exactly from the final schema alone.

## Safe reconciliation decision

**Do not apply SQL migrations to production and do not merge a purportedly synchronized migration directory yet.** Recover exact original SQL for each live-only migration from a trusted backup/export/deployment artifact, and compare all four timestamp variants by content and live schema effects. Where source cannot be recovered, preserve the live ledger and document the historical gap rather than fabricating SQL or using migration repair to imply execution.

## Branch status

Branch: `sync/supabase-migrations-2026-12-20`.
It contains this audit documentation and a generated live-schema TypeScript snapshot at `supabase/generated/database.types.ts`; it does not contain reconstructed historical migration SQL or a complete migration synchronization fix. No PR merge or production deployment has been performed.

## Explicitly untouched

- Supabase schema, migration ledger, data, RLS policies, functions, and secrets.
- Storefront, owner dashboard, APK, and published sites.
- Prices, orders, payments, and customer data.
- Make scenarios and WhatsApp templates.
- Leaked Password Protection setting.
