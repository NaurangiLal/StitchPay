# StitchPay — Security & Logic Audit Fixes

**Date:** 2026-07-02
**Context:** Two independent review agents cross-verified the product — one against the PRD
(`.kiro/specs/small-business-finance-loyalty/requirements.md`), one for security/logic/edge-case
flaws. This document records the confirmed defects, their root causes, the fixes applied, and the
follow-ups intentionally left for a later pass.

---

## Summary of changes

| # | Severity | Issue | Status | Primary files |
|---|----------|-------|--------|---------------|
| 1 | **Critical** | IDOR — no server-side authorization (cross-tenant read/write/delete) | ✅ Fixed | `lib/auth/authz.ts` (new), `lib/actions.ts` |
| 2 | **High** | Transaction amount / split-sum not validated server-side | ✅ Fixed | `lib/actions.ts` |
| 3 | **High** | Silent Prisma→mock fallback masks live DB errors / fabricates data | ✅ Fixed | `lib/db.ts` |
| 4 | **Medium** | `AT_RISK` segment unreachable (classifier ordering) + stale stored segment | ✅ Fixed | `lib/mockDb.ts`, `lib/db.ts` |
| 5 | **Medium** | `repeatCustomerCount` double-counts (per-transaction, not per-customer/day) | ✅ Fixed | `lib/db.ts`, `lib/mockDb.ts` |
| 6 | **Medium** | Dashboard "Total Sales" is lifetime but labeled "vs last 30 days" | ✅ Fixed | `app/(app)/dashboard/page.tsx` |
| 7 | **Low** | `getMerchants()` / `getUsers()` leaked the full merchant + user roster | ✅ Fixed (via #1) | `lib/actions.ts` |

Follow-ups not done this pass are listed at the end.

---

## 1. IDOR — server-side authorization (Critical)

**Root cause.** Every Server Action called only `requireSession()` — which proves *a* Supabase
session exists (authentication) — then forwarded client-supplied `storeId` / `merchantId` /
`customerId` / `userId` straight to Prisma with **no ownership check** (authorization). Because
Server Actions are directly-callable POST endpoints, a signed-in user of Merchant B could script
calls to read, write, or delete Merchant A's data (customers/PII, revenue, transactions, stores,
staff), entirely bypassing the client-side UI and the dev switchers.

**Fix.** Added an authorization layer that resolves the caller's **real** app `User` from the
verified session and enforces tenancy on every action:

- New `lib/auth/authz.ts`:
  - `authContext()` — returns the caller's app `User` (with `merchantId` + `assignedStoreIds`) when
    a real DB is in use; returns `null` in mock/demo mode so the zero-config demo still works.
  - `assertRole(user, roles)` — role gate (OWNER/MANAGER/CASHIER).
  - `accessibleStoreIds(user)` — the store IDs the user may touch (OWNER or unassigned staff = all
    merchant stores; assigned staff = their stores only).
  - `assertStoreAccess`, `assertCustomerAccess`, `assertUserInMerchant` — ownership checks.
- `lib/actions.ts` now, for every action:
  - **Ignores client-supplied `merchantId`/`userId`** and substitutes the session identity
    (`getStores`, `getUsers`, `getMerchant(s)`, `getStoresForUser`, `addUser`, `createStore`).
  - **Asserts store/customer ownership** before any store- or customer-scoped read/write
    (`getCustomers`, `getTransactions`, `getDailySummaries`, `getRewardRules`, `addTransaction`,
    `addCustomer`, `updateCustomer`, `deleteCustomer`, `updateStoreProfile`, `deleteStore`).
  - **Enforces roles** for privileged ops (staff management + store create/delete = OWNER;
    store-profile + reward-rule edits = OWNER/MANAGER).

**Verified.** The two seeded merchants have disjoint store sets; `assertStoreAccess(nehaB, storeA)`
and `assertCustomerAccess(nehaB, customerA)` both correctly deny.

> Note: this makes the navbar's **dev merchant/user switchers inert on the server** — switching
> identity in the client no longer changes what the server returns (it always scopes to the
> logged-in user). That is the intended end state; the switchers should be removed (see follow-ups).

---

## 2. Server-side transaction validation (High)

**Root cause.** The "split amounts must equal the total" and amount-range checks lived only in the
client modal (`record-payment-modal.tsx`). A crafted `addTransaction` call could record a total that
doesn't reconcile with its payment-mode splits (breaking daily-summary revenue math and loyalty
points), or pass **negative** amounts to *decrement* a store's revenue or a customer's points.

**Fix.** `validateTransactionInput()` in `lib/actions.ts`, run on every `addTransaction`:
`amount` finite and in `₹0.01…₹9,99,999.99`; ≥1 payment method; each split method valid and
`amount > 0`; `sum(splits) === amount` within ₹0.01 tolerance.

---

## 3. Silent Prisma→mock fallback (High)

**Root cause.** Every `dbService` method caught DB errors and **fell through to the in-memory mock**.
With a real database configured, a transient error (connection drop, constraint violation mid-
`$transaction`) would silently return fake seeded data on reads, or write a "successful" payment
only to volatile memory (lost on restart) — while the UI reported success. This can fabricate or
lose real financial data and masks outages.

**Fix.** `lib/db.ts` now routes every method through a `dbOp(op, run, fallback)` helper: the mock is
used **only when there is no configured database** (demo mode). If the app is connected to a DB and a
query throws, the error is **propagated**, not swallowed. This also fixes the related bug where a
unique-email violation in `addUser` was swallowed into a mock write.

---

## 4. `AT_RISK` segment unreachable (Medium)

**Root cause.** `classifySegment` checked `visits >= 3 → REPEAT` *before* the `AT_RISK` recency
check, so any customer who had ever been a repeat was never flagged at-risk. Compounding this, the
stored `segment` is written at transaction time using "now" as the last-visit date, so it never
becomes `AT_RISK` on its own.

**Fix.**
- `lib/mockDb.ts` `classifySegment`: check "lapsed" first — `visits >= 1 && daysSince > 30 →
  AT_RISK` — before HIGH_SPENDER/REPEAT/NEW.
- `lib/db.ts` `getCustomers`: **recompute the segment at read time** using the customer's latest
  completed-transaction date (included via a `take: 1` join), so lapsed customers actually surface
  in the Customers page tabs, dashboard "At-Risk" tips, and loyalty win-back recommendations.

---

## 5. `repeatCustomerCount` double-counts (Medium)

**Root cause.** On each completed transaction, the daily summary incremented `repeatCustomerCount`
whenever the customer had *any* prior completed transaction — so one customer buying 3× in a day
added 3. It was a repeat-*transaction* count masquerading as distinct repeat *customers*.

**Fix.** Both `lib/db.ts` and `lib/mockDb.ts` now increment **at most once per customer per day**:
the customer must have a completed transaction from a *previous* day **and** no earlier completed
transaction already counted *today*.

---

## 6. Dashboard "Total Sales" window/label mismatch (Medium)

**Root cause.** The headline KPIs summed **all** transactions ever, but the "Total Sales" card was
labeled "vs last 30 days" with a 15-vs-15-day trend — so the number and its own trend described
different periods.

**Fix.** `app/(app)/dashboard/page.tsx` windows all four KPIs (sales, tx count, AOV, repeat rate) to
the **last 30 days**, matching the trend and labels (all cards now read "last 30 days").

---

## 7. Merchant / user roster leak (Low)

Resolved by #1: `getMerchants()` now returns only the caller's own merchant, and `getUsers()` is
scoped to the caller's merchant (client `merchantId` ignored).

---

## The authorization model (for future contributors)

```
Client component
  └─ lib/actions.ts  (Server Action, 'use server')
       ├─ requireSession()            ← AUTHENTICATION (session.ts): valid Supabase session?
       ├─ authContext()               ← resolve real app User (or null in demo mode)
       ├─ assertRole / assertStoreAccess / assertCustomerAccess / assertUserInMerchant
       └─ dbService.*                 ← lib/db.ts → Prisma (real DB) or mockDb (demo only)
```

- **Never trust client-supplied `merchantId`/`userId`.** Substitute the session identity.
- **Enforce at the data boundary (the action), not the Proxy.** Server Actions POST to their own
  route; a Proxy matcher change can silently stop covering them. The Proxy remains an optimistic
  first gate only.
- **Mock/demo mode** (`useDb() === false`, i.e. no `DATABASE_URL`) skips ownership checks — there is
  no real tenant to protect and there is no linked app user to resolve.

---

## Verification performed

- `npx tsc --noEmit` — clean.
- Data-isolation check against the live DB: Merchant A and B have disjoint store sets;
  `assertStoreAccess` / `assertCustomerAccess` deny cross-tenant access.
- Routes serve without compile errors (`/` 200, `/login` 200, `/dashboard` → 307 `/login`).

---

## Follow-ups

1. ✅ **DONE — Removed the dev merchant/user switchers** from `components/layout/navbar.tsx`
   (they were inert on the server after the authz change and misleading). The navbar now keeps only
   the store switcher (scoped to the user's accessible stores) and a sign-out user menu.
2. **Delete the 5 stray unlinked `auth.users`** (e.g. `owner@stitchpay.app`,
   `engineeringforengine@gmail.com`) from Supabase → Authentication → Users. They no longer break
   login (the layout signs orphan sessions out) but serve no purpose.
3. ✅ **DONE — Inverted the Proxy guard** (`lib/supabase/proxy-session.ts`): now guards by a
   `PUBLIC_ROUTES` allowlist (`/`, `/login`) instead of a hardcoded protected-prefix list, so any
   new/unknown route is protected by default. Verified: unauthenticated `/dashboard`, `/settings`,
   `/loyalty`, and an unknown route all redirect to `/login`; `/` and `/login` stay open.
4. ✅ **DONE — Loyalty rule-toggle failure UX** (`app/(app)/loyalty/page.tsx`, PRD Req 7.4): the
   toggle now updates optimistically; on persist failure it reverts and shows an inline error on the
   rule card (no more silent `console.error`, and no full-page reload on success). Verified the
   success path end-to-end (toggle flips in place and persists to the DB).
5. **Unify the "repeat customer" definition** — the daily-summary field, the reports page, and the
   dashboard each compute repeat customers differently. Semantics are now internally correct but the
   three code paths should be consolidated.
6. **PRD literal-text deviations** (low): Create-Store success toast text + `window.location.reload()`
   (Req 13.5); transactions empty-state "clear filters" wording (Req 5.11); Add-Staff name
   `maxLength=100` (Req 9.8); seed dataset counts vs single-merchant spec (Req 10.5 — intentional
   multi-tenancy expansion).
