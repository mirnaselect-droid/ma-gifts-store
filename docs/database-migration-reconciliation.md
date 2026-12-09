# Supabase migration reconciliation — M&A Gifts

Status checked against Supabase project `bxaksbstuwzfuzbtdwsw` and GitHub `main` on 2026-12-09.

## Safety status

- No database migration was applied during this review.
- No Edge Function was deployed.
- No production deployment was triggered.
- Existing customer/order/payment data was not modified.
- The migration `20261209010000_preserve_order_snapshots_and_realtime.sql` is present in `main` but remains pending review and application.

## Migration ledger vs repository

The remote Supabase migration ledger contains 25 records. The repository migration directory contains 14 SQL files.

Eleven remote migration names have a same-name SQL file in the repository. Three of those have a different timestamp prefix in the repository than the version recorded remotely:
- `made_to_order_inventory`: remote `20261121030836`, repository file `20261121030000_made_to_order_inventory.sql`
- `product_quality_pricing`: remote `20261124042918`, repository file `20261124060000_product_quality_pricing.sql`
- `add_support_messages_sender_index`: remote `20261130192424`, repository file `20261130190000_add_support_messages_sender_index.sql`

The following remote ledger records have no same-name file in the current repository directory:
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

The repository also has these files without a same-name remote ledger record:
- `20261124070000_governorate_shipping_fees.sql`
- `20261124071000_free_shipping_rules.sql`
- `20261209010000_preserve_order_snapshots_and_realtime.sql` (intentionally pending)

GitHub path history returned no commits for the 14 missing remote migration filenames. Do not fabricate historical SQL or replay these migrations based only on their names.

## Verified live database state

- `orders` contains 7 rows; `order_items` contains 7 rows.
- `order_items` has `quality`, `quality_snapshot`, and `product_snapshot` columns, but all 7 existing rows currently have null snapshot fields.
- `orders.payment_method` still defaults to `cash_on_delivery`.
- `supabase_realtime` currently includes `public.orders`, but not `public.order_items`.
- `store_settings` public SELECT policy exposes only `storefront`, `locales`, and `shipping`; other keys require an authenticated store admin.
- `order_items` RLS SELECT policy permits the owning customer or a store admin to read rows.
- `store-media` is public for storefront images. `payment-receipts` is private, limited to 5 MiB and JPEG/PNG/WebP.
- The secure order-creation function currently validates payment methods against `pending_selection`, `wallets`, `instapay`, `bank_cards`, and `bank_transfer`; it does not accept cash on delivery. Its current INSERT does not write the snapshot columns.


## Additional findings from the follow-up review

- The live shipping settings are configured for Egypt, Saudi Arabia, UAE, Kuwait, and Libya, with country-specific currencies and area fees/delivery estimates. The live secure order function already reads this country/area structure; the pending migration preserves that flow while adding order snapshots.
- The live secure order function currently supports quality options and country currency pricing, but does not yet write `quality_snapshot` or `product_snapshot` during the order-item INSERT.
- The repository file named `20261124060000_product_quality_pricing.sql` is not a trustworthy reconstruction of the remote `20261124042918 product_quality_pricing` migration: its SQL largely repeats the made-to-order inventory/order-creation migration rather than clearly representing a standalone product-quality schema change. The exact remote SQL was not found in the checked branches or repository code search. Keep this as an unresolved historical gap.
- The pending snapshot migration's free-shipping threshold was corrected on `main` from `>= 5500` to `> 5500` EGP so an order totaling exactly 5,500 EGP does not receive threshold-based free shipping. The separate Original/Mirror-only rule remains unchanged.
- No exact source for the missing remote migration files was found in the checked branches. This is not proof that no backup exists; continue searching trusted deployment/export artifacts before considering any ledger repair.


## Customer-facing contact and payment-source review

- The public `storefront` settings currently contain multiple Orange Cash destination entries. The existing public SELECT policy exposes the full `storefront` JSON row, so any value stored there is readable to storefront visitors through the Supabase API, even if the UI hides it.
- The owner-only `owner_notifications` settings row does not currently exist in the live database. The admin UI can create it when saved, but no notification numbers were written during this review.
- The storefront currently displays only the first Orange Cash entry in customer-facing pages after the latest frontend changes. This is a presentation safeguard, not a database privacy boundary.
- The business WhatsApp contact is now read from the owner-configured public `storefront.contact.whatsapp` field; hardcoded fallback contact numbers were removed from the storefront and admin defaults. Until the owner configures that public contact field, WhatsApp contact links remain hidden.
- Before enabling customer-facing payments or notifications, the owner must verify that the public Orange Cash list contains business payment destinations only. Any personal/internal notification number must be kept exclusively in the private `owner_notifications` setting and must not be placed in the public `storefront` JSON.
- The deployed `submit-payment` Edge Function is version 3 and validates the uploaded receipt object, then writes `payment_receipt_path` and `payment_receipt_uploaded_at` to the order. The repository source had drifted from the deployed version; it has now been synchronized on `main`. No Edge Function was redeployed.
- The deployed `create-order` Edge Function currently performs a second, post-RPC snapshot update for quality-selected items only. The pending database migration will write complete snapshots atomically in `create_customer_order_secure`; after applying it, the deployed Edge Function's secondary update would overwrite some of that richer snapshot data. Do not apply the migration until the Edge Function source/deployment plan is aligned to remove that redundant post-RPC update. The repository's current `create-order` source does not contain that secondary update block.

## Safe reconciliation plan

1. Preserve the remote migration ledger; do not delete or rewrite applied history.
2. Recover the exact SQL for missing migrations from trusted backups, prior exported migration bundles, or deployment/audit artifacts. If exact SQL cannot be recovered, document the historical gap rather than inventing it.
3. Compare repository migration contents and timestamps against the remote ledger. For same-name/different-version entries, verify the SQL is equivalent before deciding whether to restore the remote version filename or use Supabase migration repair to align bookkeeping. Repair changes migration history only; it must not be used to pretend unexecuted schema changes were applied.
4. Re-check the live schema against the pending `20261209010000` migration, including function signature, selected product columns, existing constraints, RLS, and publication membership.
5. Only after explicit owner approval, apply the pending migration once, then verify the new function definition, payment default, Realtime publication, and a controlled test order. Never backfill historical snapshots from current product data.

## Known Supabase advisory notes

- Leaked-password protection is disabled in Auth; review the project plan and Auth settings before enabling.
- The coupon-validation function is SECURITY DEFINER and executable by authenticated users. Its body requires `auth.uid()` and returns validation/discount data; confirm this exposure is intentional before changing privileges or function security mode.
