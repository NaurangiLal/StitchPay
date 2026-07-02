# Stage 5 — Auth setup (your tasks)

The login system is built (Supabase Auth via @supabase/ssr, server-side session guards,
a route Proxy, and a provisioning script). These steps are on your side.

## 1. Install dependencies
```bash
cd D:\Internship\Prototype
npm install
```

## 2. Fill in `.env` (three keys, from Supabase → Project Settings → API)
```env
NEXT_PUBLIC_SUPABASE_URL="https://<PROJECT-REF>.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="<anon public key>"
SUPABASE_SERVICE_ROLE_KEY="<service_role secret>"     # secret — server/script only
```
(The DB `DATABASE_URL` / `DIRECT_URL` you already set stay as they are.)

## 3. Enable email auth, turn OFF email confirmation
Supabase → **Authentication → Sign In / Providers → Email**: enabled, and
**disable "Confirm email"** (so accounts work immediately — fine for a prototype).

## 4. Provision + link the demo logins (the key step)
This creates Supabase Auth accounts for the seeded owners/staff and links them to
their app records. It's idempotent — if you already created some auth users by hand,
it reuses them and just sets the password + link.
```bash
node --env-file=.env scripts/provision-auth.mjs
```
All demo accounts get the password **`stitchpay123`**.

## 5. Run it and sign in
```bash
npm run dev
```
Log in at http://localhost:3000/login with a demo account, e.g.
`shivansh@shauryafinance.com` / `stitchpay123` (Shaurya owner) or
`neha@vermaretail.com` / `stitchpay123` (Verma owner) — each sees only their own data.

---
**If login bounces back with "account isn't linked":** you haven't run step 4 yet
(the app user's `supabaseUserId` is still empty). Run `provision-auth.mjs` and retry.
