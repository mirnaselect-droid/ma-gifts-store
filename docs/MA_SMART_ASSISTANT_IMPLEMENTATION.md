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
This PR is a UI foundation only. AI provider, WhatsApp, scheduled report delivery, and server-side draft storage are not connected. No database changes or paid services.
