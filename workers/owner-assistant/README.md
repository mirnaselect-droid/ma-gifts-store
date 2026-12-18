# M&A Owner AI Worker

Separate AI endpoint for the private owner assistant. The customer-facing assistant remains on `ma-gifts-ai-support`.

## Deploy

```bash
cd workers/owner-assistant
npx wrangler deploy
```

The deployed Worker uses the Cloudflare Workers AI binding named `AI`.

## Authentication

The browser sends the current owner Supabase access token plus the public Supabase project URL and publishable key. The Worker validates the token with Supabase Auth, then checks membership in `store_admins` using the same user JWT and anon/publishable key. It does not use a service-role key and does not trust a client-supplied user ID or system prompt.

Only allowlisted storefront preview origins and the production origin are accepted by CORS. The Worker independently checks the owner membership for every request; CORS is not treated as authentication.

## Safety

The assistant drafts and advises only. It must not send customer messages, modify orders/prices/stock, approve payments, or delete data. Do not log or expose access tokens.
