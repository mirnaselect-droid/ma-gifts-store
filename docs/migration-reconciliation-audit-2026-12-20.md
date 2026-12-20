# Migration reconciliation audit — 2026-12-20

## Current verified counts
- Supabase migration history: **27 rows**.
- GitHub `main`: **15 SQL files** in `supabase/migrations/`.
- Exact version + name matches: **8**.
- Same migration name but different timestamp: **4**.
- Remote history rows without an exact version+name file: **19** (4 have same-name files with different timestamps; 15 have no same-name file in `main`).
- This is a migration-history mismatch, not proof that the live schema itself is missing 19 features.

## Exact matches
- `20261130163601_multi_country_shipping_configuration`
- `20261130163705_secure_multi_country_order_shipping`
- `20261130171345_product_multi_currency_quality_prices`
- `20261130171828_handle_empty_currency_price_fields`
- `20261130174108_add_verified_reviews_and_secure_coupon_discounts`
- `20261130181945_index_product_reviews_order_id`
- `20261130194329_consolidate_review_and_support_read_policies`
- `20261130201537_document_coupon_validation_security_definer`

## Same-name, different timestamp — do not rename blindly
- Supabase `20261121030836_made_to_order_inventory`; GitHub has `20261121030000_made_to_order_inventory.sql`. The SQL file needs full content review before treating it as the exact historical migration.
- Supabase `20261124042918_product_quality_pricing`; GitHub has `20261124060000_product_quality_pricing.sql`. Initial inspection showed this file's SQL resembles the inventory/order-creation migration, so it is **not safe** to relabel as product-quality SQL.
- Supabase `20261130192424_add_support_messages_sender_index`; GitHub has `20261130190000_add_support_messages_sender_index.sql`. The local file creates the sender index, but verify the live definition and migration intent before renaming.
- Supabase `20261209012345_preserve_order_snapshots_and_realtime`; GitHub has `20261209030000_preserve_order_snapshots_and_realtime.sql`. The local file describes itself as a forward-only repair; it is not automatically the historical migration.

## Additional migration files recovered from another GitHub branch
The branch `feature/custom-gift-categories-no-economic` contains these 3 SQL files that are absent from `main`:
- `20261124070000_governorate_shipping_fees.sql`
- `20261124071000_free_shipping_rules.sql`
- `20261219230000_add_custom_gift_product_categories.sql`

The first two have not yet been proven to correspond to any of the 27 live migration-history rows. The last file is a feature-branch change and is not recorded in the live Supabase migration history. Their presence in another branch recovers the source files, but does **not** prove they were applied to production or that they belong in the historical ledger. Keep them out of the historical reconciliation until their SQL contents and live effects are verified.

## Safe decision
Do **not** create empty/no-op migration files, rewrite Supabase migration history, or replay guessed SQL against production. The live schema can show the current end state, but cannot reliably recover every historical data transformation or the exact sequence of intermediate states.

To achieve a trustworthy repository, reconstruct a clearly labelled **baseline/snapshot** from the live schema, then document verified forward-only migrations separately. Historical migration history should only be restored from the original SQL backups/commits. Production schema, data, orders, payments, prices, deployed storefront, admin UI, APKs and deployed sites remain untouched by this audit.
