# Deploying StitchPay to Vercel

StitchPay is a standard Next.js 16 app (App Router) backed by Supabase (Postgres
via Prisma + Supabase Auth). It deploys to Vercel with no custom config.

## 1. Prerequisites (already done for this project)
- A Supabase project (currently South Asia / Mumbai, ref `bgmjgwfvdbhynatrkqkd`)
  with the schema migrated, demo data seeded, and the 5 demo auth users provisioned.
- Google OAuth enabled in Supabase → Auth → Providers.

## 2. Import the repo into Vercel
- Vercel → **Add New → Project** → import `NaurangiLal/StitchPay-Prototype`.
- Framework preset: **Next.js** (auto-detected). Build command and output are default —
  `package.json`'s `build` runs `prisma generate && next build` so the Prisma client is
  generated on Vercel (Vercel caches `node_modules`, so this step is required).

## 3. Environment variables (Vercel → Settings → Environment Variables)
Set all five (values from Supabase → Settings → Database/API). See `.env.example`
for exact formats. Add them to **Production** (and Preview if you want branch deploys):

| Variable | Notes |
|---|---|
| `DATABASE_URL` | Transaction pooler, port **6543**, `?pgbouncer=true` — required for serverless |
| `DIRECT_URL` | Session pooler, port **5432**, same pooler host — for migrations |
| `NEXT_PUBLIC_SUPABASE_URL` | public |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public |
| `SUPABASE_SERVICE_ROLE_KEY` | **secret** — server-only (signup + provisioning) |

> The pooled `DATABASE_URL` (pgbouncer) is important on Vercel: each serverless
> invocation gets a short-lived connection, and the pooler prevents exhausting
> Postgres connections. The app already uses it at runtime.

## 4. Deploy, then wire up the production URL for auth
After the first deploy you'll get a URL like `https://stitchpay-xyz.vercel.app`.
OAuth and password-reset redirects use `window.location.origin`, so they adapt to
the deployed domain automatically — but Supabase and Google must allowlist it:

1. **Supabase → Auth → URL Configuration:**
   - **Site URL:** `https://<your-app>.vercel.app`
   - **Redirect URLs:** add `https://<your-app>.vercel.app/**`
2. **Google Cloud Console → your OAuth client → Authorized redirect URIs:**
   confirm `https://<PROJECT-REF>.supabase.co/auth/v1/callback` is listed (this is
   the Supabase callback, unchanged by the Vercel domain — it should already be there).

Without step 1, Google/reset redirects back to the app will be rejected.

## 5. Database migrations (one-time / on schema change)
The current DB is already migrated. For a fresh database or after changing
`prisma/schema.prisma`, run against the target DB (locally, with its `.env`):
```bash
npx prisma migrate deploy      # apply migrations
npx prisma db seed             # (optional) load the demo dataset
npm run provision-auth         # (optional) create + link the demo auth accounts
```
Migrations are intentionally NOT run during the Vercel build (keeps builds fast and
independent of DB reachability).

## 6. Demo mode
Leave `DATABASE_URL`/`DIRECT_URL` unset and the app runs on in-memory mock data
with no database — useful for a quick preview deploy.

## Notes
- Region: the app is fastest for users near the Supabase region (Mumbai). Consider
  setting the Vercel Serverless **Function Region** to Mumbai (`bom1`) too, so the
  server↔DB hop stays in-region.
- Login for the demo accounts: e.g. `shivansh@shauryafinance.com` / `stitchpay123`.
