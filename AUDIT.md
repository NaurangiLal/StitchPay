# StitchPay — Logic & Architecture Audit

Scope of this audit: the four questions you raised — (1) can a new User/Owner be added, (2) is store data isolated between owners, (3) can an owner monitor multiple of their own stores, (4) is CRUD complete (Store / Customer / Payment / Product) — plus the logical bugs found along the way.

**Verdict at a glance**

| # | Your question | Verdict |
|---|---------------|---------|
| 1 | Add a new User / Owner? | ✅ Works (with gaps) |
| 2 | Owner A can't see Owner B's store? | ❌ **Not enforced** — no cross-owner isolation |
| 3 | Owner can monitor multiple of *their* stores? | ✅ Works (single-merchant) |
| 4 | Full CRUD on Store / Customer / Payment / Product? | ⚠️ Partial — **Product missing entirely** |

Two findings are architectural and matter more than the rest; read those first.

---

## 🔴 Critical finding A — Supabase will never be reached from the browser

Every data-driven page (`dashboard`, `customers`, `transactions`, `loyalty`, `reports`, `settings`) is a **client component** (`'use client'`) and calls `dbService` **directly in the browser**. There are **no server actions and no API routes**.

`dbService.useDb()` returns `true` only when `process.env.DATABASE_URL` is set. In the browser that variable is `undefined` (Next.js only exposes `NEXT_PUBLIC_*` vars to the client — and rightly so, per the spec). Therefore, in the browser, `useDb()` is **always false**, and `dbService` **always falls back to the mock DB** — regardless of whether Supabase is configured.

**Consequence:** Connecting Supabase (Stage 2) cannot work as the code stands. Prisma only runs server-side, but the data layer is invoked client-side. The two never meet.

**Why this happened:** the app was built as a client-rendered demo on the in-memory mock, with Prisma present but never actually exercised from a server context.

**Fix (required for the Supabase goal):** move data access to the server — wrap each `dbService` mutation/query in a **Server Action** (`'use server'`) or expose **Route Handlers** (`app/api/.../route.ts`), and have client pages call those. The `dbService` logic itself can stay; only the *call site* moves server-side. This is the single biggest task between here and a working Supabase app.

---

## 🔴 Critical finding B — No multi-owner / multi-merchant isolation

The system is hard-wired to a **single merchant**:

- `dbService.getStores()` → `prisma.store.findMany()` with **no `merchantId` filter** → returns **every store of every merchant**.
- `dbService.getUsers()` → all users, no merchant filter.
- `dbService.getMerchant()` → `prisma.merchant.findFirst()` → always "the first merchant"; there is no concept of *the logged-in* merchant.
- `addUser()` and `createStore()` attach new records to `findFirst()` merchant.
- `login` (the `/login` page) is a **mock selector** — it picks a hardcoded account with a role, but creates **no session** and carries **no merchant identity**.

**Consequence:** If two owners (merchants) existed in the same database, Owner A's store switcher would list Owner B's stores, and the staff list would mix both. There is no row-level scoping by owner and no server-side authorization, so directly answering your question 2: **one owner is not prevented from seeing another owner's store** — the isolation simply isn't implemented.

Note this is *consistent with the current spec*, which describes a single-merchant product. So this is a **scope question, not a code defect**: if multi-owner tenancy is a real requirement, it needs to be added deliberately (a logged-in merchant identity threaded through every query + server-side checks).

---

## 1. Can a new User / Owner be added? ✅ (with gaps)

**Works:** Settings → Staff Management has an Add-Staff form with a role dropdown (`CASHIER` / `MANAGER` / `OWNER`). It calls `dbService.addUser`, which is implemented on both the Prisma and mock paths. So yes — you can add a user of any role, including a second Owner.

**Gaps:**
- **No update.** There is no `updateUser` — you can't change a staff member's name or role after creating them. CRUD is missing the **U**.
- **Weak validation vs. spec.** The spec (Req 9.10) requires rejecting an invalid email format *and* a duplicate email. The form only checks that name and email are non-empty. On Prisma, a duplicate email throws (`@unique`) and surfaces a generic "Failed to register staff"; on the **mock DB, `addUser` does not check uniqueness**, so duplicates are silently allowed in demo mode.
- **Roles aren't enforced** (see finding B / bug 7) — adding an `OWNER` grants nothing different from a `CASHIER` in practice.

---

## 2. Is one owner's store hidden from another owner? ❌

Not implemented — see **Critical finding B**. Within a single merchant there is nothing wrong; across merchants there is no isolation and no authorization layer.

---

## 3. Can an owner monitor multiple of their own stores? ✅ (single-merchant)

**Works:** the seed has 2 stores; the Navbar **Store Switcher** sets `currentStoreId`, and the data pages (`customers`, `transactions`, `loyalty`, `reports`, dashboard) filter by `currentStoreId`. So an owner can switch between and monitor several stores.

**Caveats:**
- The shell loads the store list with **`mockDb.getStores()` directly** (`app/(app)/layout.tsx`), *not* `dbService`. The Navbar likewise loads users with `mockDb.getUsers()` directly. So even after Supabase is wired, **the switchers will still show mock data** until these call sites are fixed. (Related to finding A.)
- The default `currentStoreId` in Zustand is the hardcoded mock id `'s1-samosa-hub-uuid'`. Against Supabase, store IDs are fresh UUIDs, so the default won't match any real store and the first load may show no data until a store is picked.
- `deleteStore` exists in the service but is **not wired to any UI**, and deleting the active store would leave `currentStoreId` dangling.

---

## 4. CRUD coverage

| Entity | Create | Read | Update | Delete | Notes |
|--------|:------:|:----:|:------:|:------:|-------|
| **Store** | ✅ | ✅ | ✅ | ⚠️ | Delete exists in service but **no UI**; deleting active store orphans `currentStoreId`. |
| **Customer** | ✅ | ✅ | ❌ | ❌ | **No `updateCustomer` / `deleteCustomer`** anywhere. |
| **Payment / Transaction** | ✅ | ✅ | ❌ | ❌ | No edit/void/refund. Immutability is defensible for finance, but there's no reversal flow. |
| **User / Staff** | ✅ | ✅ | ❌ | ✅ | No role/name edit. |
| **RewardRule** | ✅ | ✅ | ✅ | ❌ | Upsert covers C+U; no delete. |
| **Product** | ❌ | ❌ | ❌ | ❌ | **No Product/inventory model at all.** |

**Product is entirely absent** — there is no `Product` model in the Prisma schema or `types/index.ts`, and transactions store only a flat `amount` with no line items. So "add/remove a product" is not supported today. If product/inventory management is in scope, it's a net-new model (`Product`, and likely `TransactionLineItem`) plus schema, service methods, and UI — a meaningful addition beyond the current spec.

---

## Other logical bugs found

1. **Loyalty points ignore the reward rules.** `addTransaction` hardcodes `points = floor(amount / 10)` and never reads the store's active `POINTS` RewardRule ratio (spec Req 3.10 / 10.7). `CASHBACK` and `VISIT` rules are configurable in the UI but have **zero effect** on any transaction. The whole RewardRule engine is effectively decorative right now.

2. **No DB transaction atomicity.** The Prisma `addTransaction` performs four sequential writes (transaction, loyalty update, segment update, daily-summary upsert) **without** wrapping them in `prisma.$transaction`, despite spec Req 10.7 mandating a single atomic transaction. A mid-sequence failure leaves inconsistent data (e.g., a recorded sale with no loyalty update).

3. **Hardcoded "repeat customer" IDs.** Daily-summary repeat counting uses `['c1','c2','c3','c7','c10'].includes(customerId)` — literal seed IDs. This is meaningless for any real customer or Supabase UUID; the repeat-customer metric will be wrong in production.

4. **`AT_RISK` segment never computed on write.** Segment re-evaluation only sets `NEW` / `REPEAT` / `HIGH_SPENDER`; the `AT_RISK` (last transaction > 30 days ago) branch from spec Req 10.9 is missing.

5. **No real auth/session.** `/login` is a mock account picker; `isLoggedIn` is a client flag with no server-side route protection. Anyone can hit `/dashboard` directly. (Acceptable for a demo, blocking for production.)

6. **Role gating is cosmetic.** `currentUserRole` only hides the "Stores" settings tab on the client. The underlying `createStore` / `deleteUser` calls have no authorization, so the restriction is trivially bypassable.

---

## Recommended fix order

**Tier 1 — required for a working Supabase app (finding A):**
move the data layer server-side (Server Actions or Route Handlers); fix the two direct `mockDb` call sites in the shell/navbar; fix the hardcoded default `currentStoreId`.

**Tier 2 — correctness bugs:** apply RewardRule ratios to loyalty math; wrap `addTransaction` in `prisma.$transaction`; remove hardcoded repeat-customer IDs; implement `AT_RISK`.

**Tier 3 — CRUD completeness:** add `updateCustomer` / `deleteCustomer`, `updateUser`, wire `deleteStore` into the UI, add RewardRule delete.

**Tier 4 — scope decisions (need your call):** multi-owner isolation + real auth (finding B); a `Product` / inventory model.
