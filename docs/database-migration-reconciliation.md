# Supabase migration reconciliation — M&A Gifts

## Current verified status — supersedes older rollout notes below (2026-12-09)

## Owner-approved phone and notification routing — 2026-12-09

The owner clarified the final routing and this section supersedes earlier interpretations:

- Business number `012188089942`: receive wallet transfers; receive the complete order notification/details; receive payment-proof submissions; remain the sole customer-contact / WhatsApp business channel; handle business operations.
- Personal number `01210597683`: receive wallet transfers and a complete internal order notification including customer name, amount, and full order/item/quality details. It must not be used to contact customers, send customer messages, or receive/send customer payment-proof communications.
- Both numbers are currently configured in the public `Orange Cash` wallet list (`wallets.orange_cash_numbers`). The legacy scalar `wallets.orange_cash` remains the business number. No Vodafone Cash, Etisalat Cash, or WE Pay numbers are configured in the live storefront settings.
- The current order-creation Edge Function only creates the order; it does not deliver automated phone notifications. The WhatsApp Cloud API setup remains deferred until the store's core checks are complete. Do not claim either phone is receiving automatic order notifications yet.
- When notification delivery is implemented, send two distinct internal notifications with the above routing. The personal number must never be included in customer-facing contact links, checkout instructions, public business profile, or customer payment-proof workflows. The business number remains the only customer-facing contact number.


A fresh read-only inspection after the earlier review found that the previously pending rollout has since been applied to the live Supabase project:

- Remote migration ledger now includes `20261209012345 preserve_order_snapshots_and_realtime`. This is the applied remote record; the repository still contains a separately named forward-only review file `20261209030000_preserve_order_snapshots_and_realtime.sql`. Do not apply the latter again or repair the ledger until the exact relationship between these two files has been reconciled.
- Live `orders.payment_method` default is now `pending_selection`.
- Live `public.order_items` is now included in `supabase_realtime`.
- Live secure RPCs remain service-role-only for order creation.
- Deployed Edge Functions are now `create-order` version 9 and `submit-payment` version 4. Their deployed source contents were compared byte-for-byte with the corresponding files on GitHub `main`; both match.
- `create-order` no longer performs the redundant post-RPC snapshot update. The order RPC remains responsible for atomic product and quality snapshots.
- The latest GitHub `main` commit inspected was `2cee4db9d019bd54e0df0bbfd2a43b5a66775963`; its three build checks completed successfully.
- Current Supabase advisories: leaked-password protection is disabled; `validate_store_coupon` is SECURITY DEFINER and executable by authenticated users. Its body requires a signed-in user and returns coupon validation/discount information. The coupon table itself is admin-only under RLS, so SECURITY DEFINER is currently the mechanism allowing customers to validate a coupon. Do not revoke this grant or change it to SECURITY INVOKER without redesigning the customer coupon flow.
- The deployed `submit-payment` validates the authenticated user's receipt path and verifies the object exists in the private `payment-receipts` bucket before marking the payment submission pending. It also checks that the selected payment method is configured.
- The current `storefront` settings expose only the configured public payment details and customer-facing configuration. No bank-card or bank-transfer account details have been added by this review.

- A privacy re-check found that the personal notification number had also been included in the public `storefront.wallets.orange_cash_numbers` array. Removed that personal number from the public array while preserving the configured business Orange Cash number. Post-update verification confirmed one public wallet entry and no occurrence of the personal number in that array. The private notification destination still needs to be configured and verified separately; do not assume personal-number notifications are active.
- The current Supabase `get_issues` scan reports leaked-password protection disabled. It also flags `validate_store_coupon` as SECURITY DEFINER callable by authenticated users; this is currently intentional because coupon rows are admin-only under RLS while signed-in customers need to validate coupons. Its body requires `auth.uid()` and returns only validity/discount information. Keep this grant unless the coupon flow is redesigned.

This current status supersedes older statements below that describe migration `20261209030000` as pending, or `create-order` v7 / `submit-payment` v3 as deployed. Those statements are retained only as historical notes from the earlier inspection and must not be used as the current deployment state.


Status checked against Supabase project `bxaksbstuwzfuzbtdwsw` and GitHub `main` on 2026-12-09.

## Safety status

- No database migration was applied during this review.
- No Edge Function was deployed.
- No production deployment was triggered.
- Existing customer/order/payment data was not modified.
- The migration `20261209030000_preserve_order_snapshots_and_realtime.sql` is present in `main` but remains pending review and application.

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
- `20261209030000_preserve_order_snapshots_and_realtime.sql` (intentionally pending)

GitHub path history returned no commits for the 14 missing remote migration filenames. Do not fabricate historical SQL or replay these migrations based only on their names.

## Verified live database state

- `orders` contains 7 rows; `order_items` contains 7 rows.
- `order_items` has `quality`, `quality_snapshot`, and `product_snapshot` columns, but all 7 existing rows currently have null snapshot fields.
- `orders.payment_method` still defaults to `cash_on_delivery`.
- `supabase_realtime` currently includes `public.orders`, but not `public.order_items`.
- `store_settings` public SELECT policy exposes only `storefront`, `locales`, and `shipping`; other keys require an authenticated store admin.
- `order_items` RLS SELECT policy permits the owning customer or a store admin to read rows.
- `store-media` is public for storefront images. `payment-receipts` is private, limited to 5 MiB and JPEG/PNG/WebP.
- The secure order-creation function validates payment methods against `pending_selection`, `wallets`, `instapay`, `bank_cards`, and `bank_transfer`; it does not accept cash on delivery. Its live `order_items` INSERT already writes both `quality_snapshot` and `product_snapshot` atomically.


## Additional findings from the follow-up review

- The live shipping settings are configured for Egypt, Saudi Arabia, UAE, Kuwait, and Libya, with country-specific currencies and area fees/delivery estimates. The live secure order function already reads this country/area structure; the pending migration preserves that flow while adding order snapshots.
- The live secure order function supports quality options and country currency pricing, and its current order-item INSERT already writes `quality_snapshot` and `product_snapshot` atomically. The 7 existing null snapshot rows are historical and must not be backfilled from current product data.
- The repository file named `20261124060000_product_quality_pricing.sql` is not a trustworthy reconstruction of the remote `20261124042918 product_quality_pricing` migration: its SQL largely repeats the made-to-order inventory/order-creation migration rather than clearly representing a standalone product-quality schema change. The exact remote SQL was not found in the checked branches or repository code search. Keep this as an unresolved historical gap.
- The pending snapshot migration's free-shipping threshold was corrected on `main` from `>= 5500` to `> 5500` EGP so an order totaling exactly 5,500 EGP does not receive threshold-based free shipping. The separate Original/Mirror-only rule remains unchanged.
- No exact source for the missing remote migration files was found in the checked branches. This is not proof that no backup exists; continue searching trusted deployment/export artifacts before considering any ledger repair.


## Customer-facing contact and payment-source review

- The public payment page previously had a hardcoded fallback InstaPay handle and URL. The live storefront settings already contain the same owner-configured values, so the fallback was unnecessary. Removed the hardcoded fallback from `src/App.tsx` and made the InstaPay link render only when an owner-configured URL exists. No payment settings were changed.

- The public `storefront` settings currently contain multiple Orange Cash destination entries. The existing public SELECT policy exposes the full `storefront` JSON row, so any value stored there is readable to storefront visitors through the Supabase API, even if the UI hides it.
- The owner-only `owner_notifications` settings row does not currently exist in the live database. The admin UI can create it when saved, but no notification numbers were written during this review.
- The storefront currently displays only the first Orange Cash entry in customer-facing pages after the latest frontend changes. This is a presentation safeguard, not a database privacy boundary.
- The business WhatsApp contact is now read from the owner-configured public `storefront.contact.whatsapp` field; hardcoded fallback contact numbers were removed from the storefront and admin defaults. Until the owner configures that public contact field, WhatsApp contact links remain hidden.
- Before enabling customer-facing payments or notifications, the owner must verify that the public Orange Cash list contains business payment destinations only. Any personal/internal notification number must be kept exclusively in the private `owner_notifications` setting and must not be placed in the public `storefront` JSON.
- The deployed `submit-payment` Edge Function is version 3 and validates the uploaded receipt object, then writes `payment_receipt_path` and `payment_receipt_uploaded_at` to the order. The repository source had drifted from the deployed version; it has now been synchronized on `main`. No Edge Function was redeployed.
- The deployed `create-order` Edge Function is version 7 and currently performs a second, post-RPC snapshot update for quality-selected items only. This secondary update would overwrite part of the richer atomic snapshot written by the pending migration. The current `main` source for `supabase/functions/create-order/index.ts` has already removed that secondary update, but the deployed version has not been updated. The deployed `submit-payment` Edge Function is version 3 and its current source on `main` is synchronized, including private receipt-object validation and saving `payment_receipt_path`. Do not apply the snapshot migration as a standalone action: coordinate the database migration and `create-order` deployment in a short checkout maintenance window, then verify new orders with and without quality options. No function was deployed during this review.

## Snapshot migration preflight — 2026-12-09 follow-up

- Live function ACL was checked directly: both secure RPCs are owned by `postgres` and executable only by `postgres` and `service_role`; there is no public/anon/authenticated execute grant. The pending migration's revoke/grant statements are therefore an idempotent reinforcement, not a new privilege model.
- The pending migration was narrowed on `main` after confirming the live function already writes snapshots: its full `CREATE OR REPLACE FUNCTION` block was removed to avoid an unnecessary production RPC replacement. The SQL now only sets `orders.payment_method` default to `pending_selection`, reasserts service-role-only execution for the inner RPC, and adds `order_items` to Realtime if missing.

- Confirmed the live secure order function already selects the product name/description/image/translation fields and inserts both snapshots in the same transaction as each order item. The migration no longer replaces this live function; it only adjusts the payment default, confirms its existing service-role-only execute grant, and adds `order_items` to Realtime.
- Existing `order_items` constraints do not reject nullable JSONB snapshots or the migration's item inserts. Customer SELECT RLS remains owner/admin scoped.
- The migration's `order_items` Realtime addition is still required; the table is not currently in `supabase_realtime`.
- The live order RPC chain is `create_customer_order_with_coupon_secure` → `create_customer_order_secure`. The coupon wrapper calls the inner function and returns its JSON plus discount details, so the existing atomic snapshot insert covers coupon and non-coupon orders without changing the wrapper.
- Both deployed Edge Functions were inspected read-only: `create-order` v7 still has the post-RPC snapshot update; `submit-payment` v3 validates the private receipt object and saves its path/timestamp. GitHub `main` already has the redundant `create-order` update removed and the `submit-payment` source synchronized. No deployment was performed.
- Recommended rollout order: (1) pause checkout briefly and deploy the already-reviewed `create-order` source from `main` to remove its redundant post-RPC update; (2) apply the now-minimal migration (payment default + execute grants + Realtime publication); (3) run controlled order tests with/without quality and with/without coupon; (4) reopen checkout. This avoids the deployed v7 post-RPC update overwriting the already-existing full snapshots. This rollout has NOT been authorized or performed.

## Safe reconciliation plan

1. Preserve the remote migration ledger; do not delete or rewrite applied history.
2. Recover the exact SQL for missing migrations from trusted backups, prior exported migration bundles, or deployment/audit artifacts. If exact SQL cannot be recovered, document the historical gap rather than inventing it.
3. Compare repository migration contents and timestamps against the remote ledger. For same-name/different-version entries, verify the SQL is equivalent before deciding whether to restore the remote version filename or use Supabase migration repair to align bookkeeping. Repair changes migration history only; it must not be used to pretend unexecuted schema changes were applied.
4. Re-check the live schema against the pending `20261209030000` migration, including function signature, selected product columns, existing constraints, RLS, and publication membership.
5. Only after explicit owner approval, apply the pending migration once, then verify the new function definition, payment default, Realtime publication, and a controlled test order. Never backfill historical snapshots from current product data.

## Known Supabase advisory notes

- Leaked-password protection is disabled in Auth; review the project plan and Auth settings before enabling.
- The coupon-validation function is SECURITY DEFINER and executable by authenticated users. Its body requires `auth.uid()` and returns validation/discount data; confirm this exposure is intentional before changing privileges or function security mode.


## Preview deployment routing — 2026-12-09

Cloudflare Pages project `ma-gifts-store-preview` had production deployments disabled (intentionally, to protect the live store) and its custom preview branch allowlist did not include `main`. This prevented new `main` commits from generating an updated preview URL. Added `main` to the preview branch allowlist while keeping `production_deployments_enabled=false`. This is preview-only and does not enable or change the live production site.
