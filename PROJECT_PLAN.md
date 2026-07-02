# StitchPay — Project Plan

> **Goal:** Take the existing StitchPay codebase from "scaffolded but unverified" to a **fully functioning web app running on a Supabase PostgreSQL database**, with every feature in the spec working end-to-end.

This document lays out the **stages**, the **Job To Be Done (JTBD)** at each stage, and the **what / why / how** behind every significant decision. It is the single source of truth for how the build proceeds.

---

## 1. What we are building

**StitchPay** is a finance + loyalty platform for Indian small businesses (retailers, cafés, kiosks). A shop owner can:

- Record payments in multiple modes — UPI, Card, Cash, or a Split across all three.
- Watch store performance on a live dashboard (sales, transaction count, average order value, repeat-customer rate, revenue trend, payment-mode split).
- Manage a customer registry that auto-segments people into New / Repeat / High-Spender / At-Risk.
- Run loyalty programs (points per ₹ spent, cashback %, visit bonuses) and act on AI retention recommendations.
- View date-filtered analytics and export reports (CSV).
- Configure store profile, payment preferences, staff access, integrations, and create new store branches.

The product behaviour is fully specified in `.kiro/specs/small-business-finance-loyalty/` (13 requirements with acceptance criteria). That spec — not assumptions — is the contract this build is verified against.

### Current state (audit findings)

- ~5,500 lines of **real implementation** already exist across all 8 routes, the app shell, the record-payment modal, and the data-service layer. This is **not** a blank scaffold.
- A complete `dbService` (`lib/db.ts`) already routes between Prisma/PostgreSQL and an in-memory mock DB, including `createStore` (Requirement 13).
- A `prisma/schema.prisma`, `prisma/seed.ts`, and a 582-line `lib/mockDb.ts` with seeded demo data are present.
- **Problems found:** committed `.next/` build artifacts (~1,200 files), create-next-app boilerplate (default README, unused `public/*.svg`), a placeholder package name, and — most importantly — the app is **unverified** (we do not yet know it builds, runs, or that every feature works).

Because so much already works, the plan is **clean up → verify → connect Supabase → repair → prove**, not "rebuild from scratch." Throwing away working code would be wasteful and risky.

---

## 2. Overall Job To Be Done

> *When I (a small Indian shop owner) finish a sale, I want to record the payment, reward the customer, and see my store's performance in one place — so I can run my finances and grow loyalty without juggling separate tools.*

Everything below serves that job. Each stage also has its own narrower JTBD so progress is always tied to a concrete user or developer need.

---

## 3. Tech stack — what / why / how

The stack was already chosen by the existing code. The decision here is to **validate and keep it** rather than swap anything, because the implementation is substantial and the choices are sound. Each row states *why* it earns its place and *how* it is used.

| Technology | Why (the reason it's the right tool) | How it's used here |
|------------|--------------------------------------|--------------------|
| **Next.js 16 (App Router)** | One framework covers routing, server rendering, and server actions — fewer moving parts than a separate API + SPA. | Route group `(app)` wraps the authenticated shell; `/` and `/login` sit outside it as public pages. |
| **React 19** | Mature, component-based UI; pairs natively with Next. | All pages and interactive widgets. Client components carry `'use client'`. |
| **TypeScript** | Compile-time type safety stops whole classes of wiring bugs in the data layer. | Shared model types in `types/index.ts` mirror the Prisma models. |
| **PostgreSQL on Supabase** | Managed Postgres with zero infra to run, a dashboard + SQL editor, and room to grow into auth/storage later — all standard SQL, so no lock-in at the query layer. | Target production database. Prisma talks to it via a connection string. |
| **Prisma ORM 7** | Type-safe queries generated from one schema; migrations are version-controlled; the same client code works against any Postgres. | `lib/db.ts` issues all reads/writes; `schema.prisma` defines 10 models. |
| **In-memory mock DB** | Lets the app run with **zero** database configuration, which de-risks development and demos. | `lib/mockDb.ts`; `dbService` falls back to it when `DATABASE_URL` is unreachable. |
| **Zustand** | Minimal global client state without Redux boilerplate. | `useAppStore` holds `currentStoreId`, `currentUserId`, `isRecordPaymentOpen`. |
| **Tailwind CSS v4 + design tokens** | Utility-first styling keyed to the design system means consistent spacing/colour with no stray hardcoded values. | Tokens defined in `app/globals.css`; Teal-600 brand per `DESIGN.md`. |
| **Radix UI** | Accessible, unstyled primitives (dialog, dropdown, select, tabs) — correct keyboard/ARIA behaviour for free. | Modals, store/user switchers, settings tabs. |
| **Recharts** | Declarative, composable charts that fit a React data flow. | Revenue trend (area), payment split (donut), reports (dual-axis line + stacked bar). |
| **lucide-react** | Lightweight, consistent icon set. | KPI cards, nav, reward-type icons. |

### Why Supabase specifically (and the one nuance that matters)

**What:** Use Supabase as the hosted PostgreSQL instance behind Prisma.

**Why:** It removes the need to run and maintain a database server, while remaining ordinary Postgres — so none of the existing Prisma code changes. It also leaves an upgrade path to Supabase Auth and Storage if the product grows.

**How — two connection strings, not one:** Supabase exposes a connection *pooler* and a *direct* connection, and Prisma needs both for different jobs:

- `DATABASE_URL` → the **pooled** endpoint (port `6543`, `?pgbouncer=true`). The running app opens many short-lived connections (especially under serverless), and the pooler is built for exactly that.
- `DIRECT_URL` → the **direct** endpoint (port `5432`). Schema migrations cannot run through the pooler, so Prisma uses this only for `migrate`.

This requires a one-line addition to the `datasource` block in `schema.prisma` (`directUrl = env("DIRECT_URL")`) and both values in `.env` (which is git-ignored, so credentials are never committed).

---

## 4. Stages

Each stage below is self-contained: it states the **JTBD**, the **what / why / how**, the **deliverables**, and the **exit criteria** that must be true before moving on.

### Stage 0 — Repo cleanup ✅ (done)

**JTBD:** *When I open the repo, I want to see only meaningful source — not regenerated build junk — so I can reason about the project.*

**What:** Remove committed `.next/` build output (~1,200 files), delete unused create-next-app SVGs in `public/`, rewrite the default README to describe StitchPay, and rename the package from `temp-next-app` to `stitchpay`.

**Why:** Build artifacts are regenerated on every build and should never live in version control (the `.gitignore` already excludes them). Boilerplate adds noise and implies the project is less finished than it is. A correct package name and README are the front door of the repo.

**How:** Delete artifacts and unused assets from disk; confirm `.next` was never git-tracked (it wasn't); replace `README.md`; edit the `name` field in `package.json`.

**Deliverables:** Clean `public/`, StitchPay README, renamed package, this `PROJECT_PLAN.md`.

**Exit criteria:** No build artifacts on disk; no unreferenced boilerplate; README and package name reflect StitchPay.

---

### Stage 1 — Boot locally on the mock DB

**JTBD:** *When a developer runs `npm install && npm run dev`, the app boots and serves every page using seeded in-memory data, with no database required.*

**What:** Install dependencies, generate the Prisma client, resolve any TypeScript/compile errors, and smoke-test all 8 routes (`/`, `/login`, `/dashboard`, `/transactions`, `/customers`, `/loyalty`, `/reports`, `/settings`) against the mock DB.

**Why first, before Supabase:** It separates **code problems** from **database problems**. If a page is broken, we want to know that before introducing a network database, so we are debugging one thing at a time. It also confirms the zero-config fallback path actually works — a spec requirement in its own right.

**How:** `npm install`; `npx prisma generate`; run `npm run dev` (and a `npm run build` to surface type errors the dev server tolerates); load each route and fix whatever breaks. The `dbService` already falls back to `mockDb` when `DATABASE_URL` is unreachable, so no DB is needed here.

**Deliverables:** A running dev server; a clean `npm run build`; a per-route smoke-test note.

**Exit criteria:** Every route renders without runtime or build errors on mock data.

---

### Stage 2 — Connect Supabase

**JTBD:** *When I want my data to persist across restarts, I point the app at Supabase and the exact same app runs on real PostgreSQL.*

**What:** Add `directUrl` to the Prisma datasource, place the pooled + direct connection strings in `.env`, run `npx prisma migrate deploy` (or `migrate dev` for the first migration) to create the schema in Supabase, and `npx prisma db seed` to load the demo data. Then run the app and confirm it reads and writes live data.

**Why:** This is the user's chosen persistence layer and the difference between a demo and a real product — recorded payments, new customers, and reward-rule edits survive restarts and are visible in the Supabase dashboard.

**How:** Edit `schema.prisma` datasource → set `.env` (`DATABASE_URL` pooled, `DIRECT_URL` direct) → `prisma migrate` → `prisma db seed` → verify by recording a payment in the UI and seeing the row appear in Supabase. **Requires the Supabase project connection strings from you** (Project → Settings → Database → Connection string).

**Deliverables:** Migrated Supabase schema, seeded data, app running against Supabase.

**Exit criteria:** A write made in the UI (e.g., record a payment) is visible in the Supabase database, and a reload reflects it.

---

### Stage 3 — Feature verification against the spec

**JTBD:** *When I use any feature in the spec, it works correctly on live data — no dead buttons, no stale views.*

**What:** Walk all 13 requirements end-to-end and fix any broken wiring. The high-value checks:

1. **Landing & shell** — landing CTAs route to `/dashboard`; sidebar/navbar, store switcher, user switcher, notifications all function.
2. **Record Payment** — amount validation, SPLIT allocation maths, and a successful save that updates the linked customer's **loyalty points, visit count, and tier**.
3. **Dashboard** — four KPIs compute correctly; revenue trend, payment-split donut, and recent activity render; data re-fetches when the store changes.
4. **Transactions** — search + mode/status/date filters compose; audit modal opens; CSV export downloads filtered rows.
5. **Customers** — segment tabs with counts, search, add-customer validation (10-digit phone), loyalty data + tier chips.
6. **Loyalty** — reward-rule toggle/edit/create with validation; AI recommendation "Execute Campaign" flow.
7. **Reports** — date-range refetch; four KPIs; dual-axis line + stacked bar charts; ledger table; CSV export.
8. **Settings** — five tabs; profile save, payments toggles, staff add/delete rules, integrations, and **Create Store** (Req 13) with toast feedback.
9. **Data layer** — loyalty/tier recalculation and daily-summary upsert happen inside a single DB transaction on the Prisma path.

**Why:** A scaffold that renders is not the same as a product that works. Each acceptance criterion is a promise to the user; verification turns "looks done" into "is done."

**How:** Methodically exercise each route in the browser against Supabase data, comparing observed behaviour to the acceptance criteria, and fix discrepancies as found.

**Deliverables:** A checklist of all 13 requirements marked pass, with fixes committed.

**Exit criteria:** Every acceptance criterion observably passes on live data.

---

### Stage 4 — QA & proof

**JTBD:** *Before calling it done, I want evidence the whole thing works — not just a claim.*

**What:** Run a clean production build, fix lint issues, and capture a screenshot of every route running on Supabase data. Optionally add a short smoke checklist for future runs.

**Why:** A green build and visible screenshots are objective proof, and they catch issues the dev server hides (type errors, unused-variable lint failures, server/client boundary mistakes).

**How:** `npm run build`; `npm run lint`; load each route and screenshot it; summarise results.

**Deliverables:** Passing build + lint, a screenshot set, and a final status report.

**Exit criteria:** Build and lint are clean; screenshots show every route working on real data.

---

## 5. Revised stage order (login moved last)

At your request, real login is deferred to the end and merchant separation is done first, using a temporary dev switcher to stand in for identity in the meantime.

1. Boot & verify on mock DB
2. **Separate merchants (multi-tenant data model)** — done
3. Connect Supabase (server-side)
4. Fix features & correctness bugs
5. Real login (Supabase Auth) — last
6. QA & proof

---

## 6. What I need from you

- Stages 1–2 need nothing — merchant separation is complete and verified on mock data.
- **Stage 3 (Supabase)** needs your connection strings (pooled `DATABASE_URL` + direct `DIRECT_URL`). If the project isn't created yet, I'll give you the click-path first.

---

## 7. Progress

| Stage | Status |
|-------|--------|
| 0 — Repo cleanup | ✅ Done |
| 1 — Boot & verify on mock DB | ◻ Pending |
| 2 — Separate merchants (multi-tenancy) | ✅ Done & verified |
| 3 — Connect Supabase (server-side) | ⛔ Needs Supabase keys |
| 4 — Fix features & correctness bugs | ◻ Pending |
| 5 — Real login (Supabase Auth) | ◻ Pending (last) |
| 6 — QA & proof | ◻ Pending |

### Stage 2 — what shipped

- Seed now has **two merchants** ("Shivansh Shaurya Finance" with 2 stores; "Verma Retail Co" with 2 stores) so isolation is demonstrable.
- Every merchant-level query (`getStores`, `getUsers`, `getMerchant`, `createStore`, `addUser`) is scoped by `merchantId`.
- **Staff are restricted to assigned store(s)**: owners see all their stores; managers/cashiers see only theirs (e.g. Cashier Priya → Samosa Hub only).
- A **temporary dev merchant + user switcher** (dashed amber "Dev" chip in the top bar) lets you flip identities and watch the data isolate. It is removed when real login lands in Stage 5.
- Login now sets full identity (merchant + assigned stores); a Verma owner account was added so isolation is visible from the login screen.
- Verified: `tsc` clean, and a runtime check confirms each user sees only their own merchant's stores/customers with no cross-merchant leakage.

> **Environment note:** the Prisma engine binaries and npm cannot be reached from this sandbox, so the Prisma client can't be regenerated here — the schema change (User↔Store relation) will be applied when you run `prisma generate` / `migrate` against Supabase in Stage 3. The mock path (what runs today) is fully working.
