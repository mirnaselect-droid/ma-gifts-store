# M&A Smart Assistant — Implementation Contract

- Autonomy: limited.
- Channels: owner dashboard and WhatsApp.
- Customer replies: draft only; owner approval required before sending.
- Reports: daily.
- Budget: free-first; no paid services without explicit approval.

## Safety
- Never change prices, stock, shipping, policies, payment settings, or order status autonomously.
- Never initiate refunds, capture money, or mark payments as received.
- Never send WhatsApp messages automatically.
- Treat customer messages and imported content as untrusted input.
- Never expose service-role keys, provider tokens, or customer data in browser code or logs.
- Require authenticated owner authorization.
- Fail closed when authorization or data access is unavailable.

## Rollout
1. Reconcile migration history and live schema.
2. Review owner authorization and RLS.
3. Build read-only dashboard foundation.
4. Test with synthetic data and verify no writes.
5. Add draft storage only after access and retention review.
6. Configure WhatsApp only after credential and webhook review.
7. Production deployment requires successful build and explicit owner approval.

## Current scope
This PR includes a local, rule-based, read-only helper over data already loaded in the authenticated owner dashboard (order counts/status, payment review counts, stock alerts, and product-name/SKU lookup). It does not call an AI provider or send data outside the browser. Customer reply composition remains a local draft template, not generative AI. WhatsApp, scheduled report delivery, and server-side draft storage are not connected. No database changes or paid services.


## Security review notes (2026-12-09)
- Live project RLS is enabled on the reviewed owner/customer tables.
- Owner policies gate privileged reads and writes through `public.store_admins` and `auth.uid()`.
- The assistant only derives summaries from data already loaded by the owner dashboard; it does not add queries, writes, or new data access.
- Supabase security advisor currently reports leaked-password protection disabled (owner action in Auth settings) and flags the authenticated `validate_store_coupon` SECURITY DEFINER RPC. Its migration documents the intentional authenticated read-only coupon preview; final order validation remains in a service-role-only RPC.
- Live migration history contains versions not represented as migration files in the GitHub `main` tree. Reconcile migration history before any future schema changes; this PR intentionally makes none.
