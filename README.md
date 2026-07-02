# StitchPay

A small-business **finance + loyalty** platform for Indian retailers, cafés, and kiosks. Record multi-mode payments (UPI / Card / Cash / Split), track store performance through KPI dashboards and charts, manage a segmented customer registry, run configurable loyalty reward programs, and export business reports.

Built as a **Next.js 16 (App Router)** application following the *Stitch* design system — Corporate Modern with a Soft Edge, anchored by Teal 600.

---

## Tech stack

| Layer | Choice |
|-------|--------|
| Framework | Next.js 16 (App Router) + React 19 |
| Language | TypeScript |
| Database | PostgreSQL (Supabase) via Prisma ORM 7 |
| Demo fallback | In-memory mock DB (zero-config) |
| State | Zustand |
| UI | Tailwind CSS v4 + Radix UI + lucide-react |
| Charts | Recharts |

The data layer (`lib/db.ts` → `dbService`) transparently routes every operation to **Prisma/PostgreSQL** when `DATABASE_URL` is configured, and falls back to the **in-memory mock DB** otherwise — so the app runs with or without a database.

---

## Getting started

### 1. Install dependencies

```bash
npm install
```

### 2. Run in demo mode (no database needed)

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). With no reachable `DATABASE_URL`, the app serves seeded in-memory data.

### 3. Run against Supabase (persistent)

Set both connection strings in `.env` (Supabase → Project Settings → Database → Connection string):

```env
# Pooled connection (port 6543) — used by the running app
DATABASE_URL="postgresql://postgres.<ref>:<password>@<region>.pooler.supabase.com:6543/postgres?pgbouncer=true"
# Direct connection (port 5432) — used only by migrations
DIRECT_URL="postgresql://postgres.<ref>:<password>@<region>.pooler.supabase.com:5432/postgres"
```

Then push the schema and seed data:

```bash
npx prisma migrate deploy
npx prisma db seed
npm run dev
```

---

## Project structure

```
app/                 Routes — (app) shell group + public landing & login
  (app)/dashboard    KPI cards, revenue trend, payment-split, recent activity
  (app)/transactions Filterable ledger + CSV export + audit modal
  (app)/customers    Segmented registry + add-customer
  (app)/loyalty      Reward-rule editor + AI retention recommendations
  (app)/reports      Date-filtered analytics charts + ledger summary
  (app)/settings     Store profile, payments, staff, integrations, create-store
components/          Layout (navbar, sidebar), modals, UI primitives
lib/                 db.ts (dbService), mockDb.ts, store.ts (Zustand), utils
prisma/              schema.prisma, seed.ts
types/               Shared TypeScript model types
.kiro/specs/         Product spec (requirements, design, tasks)
DESIGN.md            Design-system reference
PROJECT_PLAN.md      Build plan, stages, JTBD, and tech-stack rationale
```

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |
