# Supabase migration ledger snapshot

> Generated from the live Supabase migration history on 2026-12-20. This is an inventory, not executable SQL. Do not copy these entries into `supabase/migrations/` as empty placeholders: that would create false migration parity and break fresh environment setup.

- Live ledger entries: 27
- SQL migration files on GitHub main: 15
- Production database was not modified.

## Live migration ledger

| Version | Name |
|---|---|
| `20261120010618` | `initial_ma_gifts_store_schema` |
| `20261120034734` | `create_owner_managed_store_media_bucket` |
| `20261121023505` | `secure_customer_order_creation` |
| `20261121030836` | `made_to_order_inventory` |
| `20261124042918` | `product_quality_pricing` |
| `20261124051017` | `free_shipping_original_mirror_only` |
| `20261128224438` | `secure_order_and_payment_stage` |
| `20261128225452` | `index_categories_parent_id` |
| `20261128225639` | `restore_stock_on_order_cancel` |
| `20261129010211` | `add_secure_customer_support_inbox` |
| `20261129032632` | `add_order_delivery_tracking_fields` |
| `20261129032924` | `default_gift_delivery_tracking` |
| `20261129033327` | `governorate_delivery_days_and_business_day_estimate` |
| `20261130163601` | `multi_country_shipping_configuration` |
| `20261130163705` | `secure_multi_country_order_shipping` |
| `20261130171345` | `product_multi_currency_quality_prices` |
| `20261130171828` | `handle_empty_currency_price_fields` |
| `20261130174108` | `add_verified_reviews_and_secure_coupon_discounts` |
| `20261130181945` | `index_product_reviews_order_id` |
| `20261130192424` | `add_support_messages_sender_index` |
| `20261130194329` | `consolidate_review_and_support_read_policies` |
| `20261130201537` | `document_coupon_validation_security_definer` |
| `20261209000752` | `secure_payment_receipt_uploads_and_quality_snapshots` |
| `20261209001021` | `store_order_product_detail_snapshots` |
| `20261209002150` | `enable_order_realtime_notifications` |
| `20261209012345` | `preserve_order_snapshots_and_realtime` |
| `20261213224323` | `scheduled_deposit_and_shipping_threshold` |

## SQL files currently tracked on main

- `supabase/migrations/20261121030000_made_to_order_inventory.sql`
- `supabase/migrations/20261124060000_product_quality_pricing.sql`
- `supabase/migrations/20261124070000_governorate_shipping_fees.sql`
- `supabase/migrations/20261124071000_free_shipping_rules.sql`
- `supabase/migrations/20261130163601_multi_country_shipping_configuration.sql`
- `supabase/migrations/20261130163705_secure_multi_country_order_shipping.sql`
- `supabase/migrations/20261130171345_product_multi_currency_quality_prices.sql`
- `supabase/migrations/20261130171828_handle_empty_currency_price_fields.sql`
- `supabase/migrations/20261130174108_add_verified_reviews_and_secure_coupon_discounts.sql`
- `supabase/migrations/20261130181945_index_product_reviews_order_id.sql`
- `supabase/migrations/20261130190000_add_support_messages_sender_index.sql`
- `supabase/migrations/20261130194329_consolidate_review_and_support_read_policies.sql`
- `supabase/migrations/20261130201537_document_coupon_validation_security_definer.sql`
- `supabase/migrations/20261209030000_preserve_order_snapshots_and_realtime.sql`
- `supabase/migrations/20261219230000_add_custom_gift_product_categories.sql`

## Reconciliation rule

Each ledger version must have its original SQL body (or a verified reconstructed migration with explicit provenance) before it is added to `supabase/migrations/`. Matching filenames or counts alone is not proof of schema parity. Never delete migration ledger rows to force a numeric match.