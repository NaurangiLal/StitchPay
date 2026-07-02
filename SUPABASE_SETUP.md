# Connecting StitchPay to Supabase

All the code is done. These steps run on **your machine** (they need internet + your database, which the build sandbox can't reach).

## 1. Put your two connection strings in `.env`

In Supabase: **Project Settings → Database → Connection string** (use the **mode dropdown**). You need two — **both must use the pooler host** (`...pooler.supabase.com`), NOT `db.<ref>.supabase.co` (that host is IPv6-only and unreachable on most networks):

- **Transaction** mode, port **6543** → `DATABASE_URL` — used by the running app (keep `?pgbouncer=true`).
- **Session** mode, port **5432** → `DIRECT_URL` — used only by migrations.

Open `.env`, uncomment the two lines, and fill in your values (keep `?pgbouncer=true` on the pooled one):

```env
DATABASE_URL="postgresql://postgres.<REF>:<PASSWORD>@aws-0-<REGION>.pooler.supabase.com:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://postgres.<REF>:<PASSWORD>@aws-0-<REGION>.pooler.supabase.com:5432/postgres"
```

`.env` is git-ignored, so your password never gets committed.

## 2. Run these commands

Run all of these from the **project root** — the `D:\Internship\Prototype` folder (the one containing `package.json`). In a terminal:

```bash
cd D:\Internship\Prototype
# Use Prisma 6 (stable). Prisma 7 changed how DB URLs are configured and needs extra setup.
npm install prisma@^6.16.1 @prisma/client@^6.16.1
npx prisma generate               # regenerate the client (adds the new staff↔store relation)
npx prisma migrate dev --name init   # create all tables in your Supabase database
npx prisma db seed                # load the 2-merchant demo dataset
npm run dev                       # run the app — now reading/writing Supabase
```

## 3. Verify it's live

- Log in (e.g. `admin@stitchpay.com` / `admin123`), record a payment.
- Open Supabase → **Table Editor → Transaction** — your new row should be there.
- Reload the app — the data persists (it's now in the real database, not memory).

## Notes

- **Demo mode still works:** leave both `.env` lines commented and the app runs on in-memory data with no database.
- **How it now works:** all data access goes through Server Actions in `lib/actions.ts`, which run on the server where Prisma executes. Previously the data layer ran in the browser, so Prisma never actually ran and everything fell back to the mock — that's the core fix of this stage.
- **If `npm run dev` or `next build` complains** about the `import * as dbService from '@/lib/actions'` line (namespace import of server actions), tell me — it's a quick swap to named imports.
- **If `npx prisma db seed` errors** on TypeScript/module resolution, run it directly:
  `npx ts-node --compiler-options '{"module":"CommonJS"}' prisma/seed.ts`
- **If migrate fails with `P1001: Can't reach database server`**, your `DIRECT_URL` is probably the IPv6-only direct host (`db.<ref>.supabase.co`). Switch it to the **Session pooler** (`...pooler.supabase.com:5432`).
## Authentication (Supabase Auth — SSR)

Login now uses **real Supabase Auth** with cookie-based SSR sessions.

- **Env:** needs `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and (for provisioning only) `SUPABASE_SERVICE_ROLE_KEY` in `.env`.
- **How it works:**
  - `proxy.ts` (this Next.js renamed `middleware` → **Proxy**) refreshes the session cookie on every request and redirects unauthenticated users away from the console routes.
  - `lib/supabase/{server,client}.ts` are the SSR server client and browser client.
  - `lib/auth/session.ts` maps the Supabase auth user → the app `User` (role/merchant/store scope) via `User.supabaseUserId`. Every Server Action calls `requireSession()`.
  - The login form signs in with the browser client; `app/(app)/layout.tsx` hydrates identity from the server session (localStorage is no longer trusted for auth).
- **Demo accounts** (all share password `stitchpay123`): `shivansh@shauryafinance.com` (Owner A), `priya@shauryafinance.com` (Cashier A), `neha@vermaretail.com` (Owner B), plus `rohan@…` and `arjun@…`.
- **Provisioning / re-linking:** the 5 seeded users are linked to Supabase Auth accounts via `npm run provision-auth`. **Re-run this after any `npm run seed`**, since re-seeding recreates the `User` rows and clears their `supabaseUserId`.
- **Scope note:** this pass covers authentication + route protection + session-verified Server Actions. Per-merchant/role **authorization** (e.g. preventing a cashier from querying another merchant's data) is not yet enforced server-side — the dev merchant/user switchers in the navbar still allow client-side identity changes.
