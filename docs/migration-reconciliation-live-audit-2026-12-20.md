# M&A Gifts — Migration reconciliation & live SQL audit
Date: 2026-12-20
Target: `bxaksbstuwzfuzbtdwsw`
Repository: `mirnaselect-droid/ma-gifts-store`
Audit branch: `sync/supabase-migrations-2026-12-20`

## Scope and safety
This is a source-recovery and read-only database audit. No SQL migration was applied, no Supabase migration history was edited, no production data or settings were changed, and no storefront/admin/APK/deployed site was touched. Leaked-password protection was not changed.

## Verified migration history
- Supabase migration-history rows: **27**.
- SQL files under GitHub `main/supabase/migrations`: **15**.
- Exact version+name matches: **8**.
- Same-name files with different timestamps: **4**.
- Remote rows without an exact file: **19** (4 same-name timestamp mismatches + 15 with no same-name file on main).

## What source recovery found
Three SQL files absent from `main` were recovered from `feature/custom-gift-categories-no-economic` and archived under `docs/recovered-unapplied-sql/`, not under `supabase/migrations/`:
1. `20261124070000_governorate_shipping_fees.sql`
2. `20261124071000_free_shipping_rules.sql`
3. `20261219230000_add_custom_gift_product_categories.sql`

These are not recorded as migrations in the live Supabase history. They are preserved for inspection only and must not be replayed as historical migrations. The shipping-fee file embeds an older order-creation function; it must not overwrite the current RPC.

## Live database checks (read-only)
The live catalog currently confirms:
- `products.track_inventory` exists.
- `product_reviews` and `store_coupons` exist.
- Orders contain `discount_amount`, `coupon_code`, `delivery_min_days`, `delivery_max_days`, and `estimated_delivery_date`.
- The current secure order RPC contains multi-country shipping, delivery estimates, product/quality snapshots, and coupon-compatible order state.
- The four product quality keys present in live product translations are exactly `Copy`, `High Copy`, `Mirror`, and `Original`; no `Economic` key was found in the inspected live product data.
- Categories `shoes`, `electronics`, `jewelry`, `gold`, `silver`, and `diamonds` already exist in the live catalog. The recovered category migration is therefore not needed to create those categories again.
- A sender index exists as `support_messages_sender_id_idx` on `support_messages(sender_id)`. The migration history names `support_messages_sender_idx`, so the history name and live index name differ, but the sender_id lookup index already exists. Do not create a duplicate index just to match a name.
- The live shipping setting is configured for Egypt, Saudi Arabia, UAE, Kuwait, and Libya. Its actual fees and message differ from the old recovered governorate SQL; do not overwrite it with that old seed.

## Confirmed business-rule discrepancy
The live `create_customer_order_secure` function currently tests:
`v_subtotal>5500 and v_currency='EGP' and v_country_code='EG'`.
That means exactly **5,500 EGP does not qualify** via the subtotal threshold. The store rule previously specified is **5,500 EGP or more**. This is a real mismatch.

A proposed, guarded SQL repair is saved separately at:
`docs/proposed-sql/free-shipping-threshold-inclusive-5500.sql`
It is not a migration and has not been run. It aborts unless the exact current condition is present once. Applying it would change production checkout behavior and requires a separate explicit go-ahead.

## Why 27/27 cannot safely be forced from current evidence
The final live schema can prove current objects and definitions, but it cannot recreate the exact historical SQL for transformations that changed data or intermediate states. In particular, the local `20261124060000_product_quality_pricing.sql` currently duplicates the made-to-order inventory migration content; it is not a trustworthy source for the remote `20261124042918_product_quality_pricing` record. The original migration SQL for the initial schema and several early security/order/support/tracking migrations is not present in the inspected branch directories.

Do not:
- create empty/no-op SQL files to make file counts equal;
- rename files to different remote timestamps without verifying exact SQL equivalence;
- delete or rewrite remote migration-history rows;
- replay old SQL over the live database;
- overwrite live shipping settings or the secure order RPC with an older recovered version.

## Safe reconciliation path
1. Preserve all 27 live history rows.
2. Recover original historical SQL from the originating commits/backup where available; if unavailable, explicitly document that the original migration is unrecoverable.
3. Create a clearly labelled schema baseline/snapshot from the current live catalog as a new starting point for future environments; do not pretend it is the original migration history.
4. Keep proposed production repairs outside `supabase/migrations/` until individually approved and tested.
5. Review and merge this audit branch only after checking the draft PR; this branch is not deployed.


## Additional Git history investigation
A repository-wide commit/path search was run for the four mismatched migration files and the missing historical timestamp variants.

Recovered evidence:
- The sender-index SQL was committed in `b74936ad6b6e34a3f1bc0c503aca8c6796464454`; its actual index name is `support_messages_sender_id_idx`. The live DB already has this index.
- The order snapshot/realtime migration has history in commits `e800492b516f050bb81a8322d6e2e171cc02cd91` and `57ddade97b4d5602709ece5be63390898074d10e`. The latter intentionally removes the function replacement to preserve the live RPC. Do not reconstruct it from the earlier, superseded full-function draft.
- The current `20261124060000_product_quality_pricing.sql` first appears in commit `214f83cd5ae23853026d85f82dea4d0290ddcf88`, whose content is a made-to-order inventory + quality-priced order function. The remote history row `20261124042918_product_quality_pricing` has no matching path or commit under its exact timestamp/name.
- The remote timestamp path `20261121030836_made_to_order_inventory.sql` and `20261124042918_product_quality_pricing.sql` return no path-specific commits. The available local made-to-order file has a separate history and later commits modifying its function for shipping and quality rules.

Conclusion: some SQL source can be traced to commits, but there is no original blob for every missing remote migration. Copying the current similarly named file under a fabricated historical timestamp would falsely claim it is the exact SQL that ran in production. The unresolved originals cannot be safely transferred to another branch unless the original blobs/backup are found.
