# Implementation Plan: StitchPay — Small Business Finance & Loyalty Platform

## Overview

The codebase already has working page skeletons for every route. Implementation is therefore
incremental hardening and gap-filling rather than greenfield work. Tasks are ordered to:

1. Extract pure business-logic functions into testable utility modules (prerequisite for tests).
2. Fix known correctness gaps (points formula uses `ratio`, AT_RISK segment, split validation server-side).
3. Complete missing UI behaviour (validation, error/empty states, CSV, modals, responsive layout, visual system).
4. Add the test suite (unit + property-based tests using fast-check + Vitest).

All code is TypeScript. Pages stay as `'use client'` components. No server-side rendering changes
are required. All data access continues through `dbService` / `mockDb`.

---

## Tasks

- [ ] 1. Extract pure business-logic utilities into `lib/loyaltyUtils.ts` and `lib/csvUtils.ts`
  - Create `lib/loyaltyUtils.ts` exporting:
    - `computeLoyaltyPoints(amount: number, ratio: number): number` — `Math.floor(amount / 10 * ratio)`
    - `classifyTier(pointsBalance: number): LoyaltyTier` — BRONZE/SILVER/GOLD thresholds
    - `classifySegment(visitsCount: number, pointsBalance: number, daysSinceLastTransaction: number): Customer['segment']` — priority-ordered HIGH_SPENDER → REPEAT → AT_RISK → NEW
    - `validateSplit(total: number, upi: number, cash: number, card: number): boolean` — `|sum − total| ≤ 0.01`
  - Create `lib/csvUtils.ts` exporting `buildCsvContent(transactions: Transaction[]): string` — header row + one data row per transaction (ID, ISO date, customer name or "Anonymous", amount, methods joined by ";", status, loyaltyPointsEarned)
  - Import and re-export these helpers so existing page code continues to compile
  - _Requirements: 3.7, 3.10, 5.9, 10.7, 10.9_

- [ ] 2. Fix correctness gaps in `lib/mockDb.ts` and `lib/db.ts`
  - [ ] 2.1 Fix loyalty points formula to use active POINTS rule ratio
    - In `mockDb.addTransaction`: look up `db.rewardRules` for an active `type === 'POINTS'` rule matching `data.storeId`; if found use `computeLoyaltyPoints(amount, rule.ratio)`, else fall back to `Math.floor(amount / 10)`
    - Apply the same fix in `db.ts` Prisma path: query `rewardRule.findFirst({ where: { storeId, type: 'POINTS', isActive: true } })` inside the existing transaction block and use `computeLoyaltyPoints`
    - Replace the inline `Math.floor(data.amount / 10)` calls with the imported `computeLoyaltyPoints`
    - _Requirements: 3.10, 10.7_

  - [ ] 2.2 Fix AT_RISK segment classification in `mockDb.addTransaction`
    - After incrementing `la.visitsCount`, compute `daysSinceLastTransaction` for the customer by finding their most recent prior transaction in `db.transactions` (excluding the current one) and computing the day delta; use 0 if no prior transaction exists
    - Replace the existing `visitsCount`-only segment logic with a call to `classifySegment(la.visitsCount, la.pointsBalance, daysSinceLast)`
    - Apply the equivalent fix in the Prisma path in `db.ts`: after updating the loyalty account, fetch the customer's most recent prior completed transaction date, compute `daysSince`, then call `classifySegment`
    - _Requirements: 10.9_

  - [ ] 2.3 Add server-side split validation in `dbService.addTransaction`
    - In `mockDb.addTransaction` and the Prisma path in `db.ts`, before inserting the transaction, call `validateSplit` when `paymentMethods.length > 1` and throw a descriptive `Error` if the invariant fails
    - _Requirements: 3.7_

- [ ]* 2.4 Write property-based tests for loyalty utilities
  - Create `__tests__/pbt/splitPayment.pbt.test.ts`
    - **Property 1: Split payment sum validation** — `fc.float` for total, upi, cash, card; assert `validateSplit` returns true iff `|sum − total| ≤ 0.01`
    - **Validates: Requirements 3.7, 3.5**
  - Create `__tests__/pbt/loyaltyFormula.pbt.test.ts`
    - **Property 2: Loyalty points formula** — `fc.float` for amount and ratio; assert `computeLoyaltyPoints` equals `Math.floor(amount / 10 * ratio)`
    - **Validates: Requirements 3.10, 10.7**
  - Create `__tests__/pbt/tierClassify.pbt.test.ts`
    - **Property 3: Tier classification exhaustiveness** — `fc.integer({ min: 0, max: 100000 })`; assert exactly one of BRONZE/SILVER/GOLD with correct boundary conditions
    - **Validates: Requirements 3.10, 10.7**
  - Create `__tests__/pbt/segmentClassify.pbt.test.ts`
    - **Property 4: Segment classification determinism** — triple of visits, points, daysSince; assert one valid segment returned, priority ordering respected
    - **Validates: Requirements 10.9**
  - Each test file must run a minimum of 100 iterations (`numRuns: 100`) using fast-check
  - _Requirements: 3.5, 3.7, 3.10, 10.7, 10.9_

- [ ] 3. Set up Vitest and fast-check test infrastructure
  - Install `vitest`, `@vitest/ui`, and `fast-check` as dev dependencies using exact pinned versions (check `package.json` for existing test runner first)
  - Add `vitest.config.ts` at project root with `environment: 'node'`, path aliases matching `tsconfig.json` `@/` → `./`
  - Add `"test": "vitest --run"` and `"test:watch": "vitest"` scripts to `package.json`
  - Create `__tests__/` directory structure: `unit/`, `pbt/`, `integration/`
  - Verify the test runner resolves `@/lib/loyaltyUtils` and `@/lib/csvUtils` correctly by running `npm run test` (should collect 0 tests without error)
  - _Requirements: (testing infrastructure)_

- [ ]* 3.1 Write unit tests for `lib/loyaltyUtils.ts` and `lib/csvUtils.ts`
  - Create `__tests__/unit/loyaltyPoints.test.ts`: `computeLoyaltyPoints(0.01, 1)` → 0; `computeLoyaltyPoints(100, 0.1)` → 1; `computeLoyaltyPoints(250, 0.1)` → 2; large amount and fractional ratio round-down case
  - Create `__tests__/unit/splitValidation.test.ts`: exact match → true; within 0.01 → true; 0.02 over → false; negative total → false
  - Create `__tests__/unit/segmentClassify.test.ts`: AT_RISK boundary (visits=2, days=31 → AT_RISK); HIGH_SPENDER takes priority over REPEAT; NEW when visits < 3 and days ≤ 30
  - Create `__tests__/unit/utils.test.ts`: `formatCurrency(0)` → `"₹0"`; `formatCurrency(1234567.89)` → correct INR grouping
  - Create `__tests__/unit/csvExport.test.ts`: empty array → 1 header line; 3 transactions → 4 lines total; "Anonymous" when customerName is null
  - _Requirements: 3.5, 3.7, 3.10, 5.9, 10.9_

- [ ]* 3.2 Write property-based tests for `buildCsvContent` and `buildDailySummary`
  - Create `__tests__/pbt/csvExport.pbt.test.ts`
    - **Property 6: CSV row correspondence** — `fc.array` of transaction records; assert `buildCsvContent` produces exactly `filteredTransactions.length + 1` non-empty lines
    - **Validates: Requirements 5.9**
  - Create `__tests__/pbt/dailySummary.pbt.test.ts` with a local `buildDailySummary` helper that mirrors the aggregation logic in `mockDb.ts`
    - **Property 5: DailySummary aggregation consistency** — `fc.array` of transactions with status and per-method amounts; assert `totalRevenue` equals sum of COMPLETED amounts; `transactionCount` equals count of COMPLETED
    - **Validates: Requirements 10.8**
  - _Requirements: 5.9, 10.8_

- [ ] 4. Harden `RecordPaymentModal` — validation, split UI, and submission flow
  - [ ] 4.1 Implement complete client-side validation in `components/modals/record-payment-modal.tsx`
    - Add amount validation: reject if empty, non-numeric, ≤ 0, or > 999999.99; show inline error and keep submit disabled
    - When paymentType is SPLIT: display three sub-fields (UPI, CASH, CARD amounts); compute running split total in real time; call `validateSplit` on every keystroke; show exact discrepancy (`₹X.XX over` / `₹X.XX short`) when invalid; disable submit while mismatch > ₹0.01
    - Guard: at least one split amount must be > 0 when in SPLIT mode
    - _Requirements: 3.3, 3.5, 3.6, 3.7, 3.8_

  - [ ] 4.2 Wire `dbService.addTransaction` with the correct points formula in the modal submission handler
    - After successful transaction insertion, verify the returned `loyaltyPointsEarned` value uses the active rule ratio (it will, once task 2.1 is done); display `+N pts earned` in the success state
    - Ensure LoyaltyAccount updates (points, visits, tier) are reflected on the Customer's card without requiring a manual page reload beyond the existing `window.location.reload()` call
    - _Requirements: 3.9, 3.10, 3.11, 3.12_

- [ ] 5. Fix and complete the Transactions Ledger page
  - [ ] 5.1 Complete validation, empty states, and error states in `app/(app)/transactions/page.tsx`
    - Wrap the initial `dbService.getTransactions` call in a try/catch that sets an `error` state string; render the error message and suppress the table when `error` is set (requirement 5.12)
    - Display the "No Transactions Found" empty-state panel with a message referencing the active filters (e.g., "No results for status: COMPLETED and mode: UPI — try clearing filters") when `filteredTransactions.length === 0` after filtering (requirement 5.11)
    - _Requirements: 5.11, 5.12_

  - [ ] 5.2 Replace the inline CSV generation with `buildCsvContent` from `lib/csvUtils.ts`
    - Import `buildCsvContent`; replace the inline header/row construction in `handleExportCSV` with a call to `buildCsvContent(filteredTransactions)`
    - Disable the Export CSV button when `filteredTransactions.length === 0` (already partially done — verify and fix the disabled prop binding)
    - _Requirements: 5.9, 5.10_

  - [ ]* 5.3 Write integration tests for `dbService` transaction operations
    - Create `__tests__/integration/dbService.test.ts`
    - Test: `mockDb` singleton preserves state across two calls to `getMockDb()` — verify same object reference
    - Test: `dbService.getTransactions` returns records sorted by `createdAt` descending — verify `result[0].createdAt >= result[1].createdAt`
    - Test: `dbService.addTransaction` with `status='FAILED'` does NOT update LoyaltyAccount
    - Test: `dbService.addTransaction` with `customerId=null` does NOT update any LoyaltyAccount
    - _Requirements: 10.4, 10.7_

- [ ] 6. Fix and complete the Customers Registry page
  - [ ] 6.1 Add phone validation and error/empty states to `app/(app)/customers/page.tsx`
    - In `handleAddCustomerSubmit`: validate phone is exactly 10 digits (`/^\d{10}$/.test(newPhone)`); display inline validation error if not; keep modal open on error
    - Wrap `dbService.getCustomers` in a try/catch that sets an `error` state; show error message and suppress customer cards when `error` is set (requirement 6.10)
    - The empty-state panel (already present) should remain visible when `filteredCustomers.length === 0` after filtering — verify this path renders correctly
    - _Requirements: 6.7, 6.8, 6.9, 6.10_

  - [ ]* 6.2 Write integration test for `dbService.addCustomer`
    - Create or extend `__tests__/integration/dbService.test.ts`
    - Test: `dbService.addCustomer` creates a customer with `segment='NEW'` and a linked `LoyaltyAccount` with `pointsBalance=0`, `cashbackBalance=0`, `visitsCount=1`, `tier='BRONZE'`
    - _Requirements: 6.8, 10.7_

- [ ] 7. Fix and complete the Loyalty & Promotions page
  - [ ] 7.1 Complete validation and toggle-revert error handling in `app/(app)/loyalty/page.tsx`
    - In `handleRuleSubmit`: add the missing `ratio > 0` check (currently only checks `isNaN`); add `minPurchase >= 0` check (reject negative values); keep editor open with user values preserved on upsert failure (requirement 7.11)
    - In `handleToggleActiveStatus`: on `dbService.saveRewardRule` failure, revert the toggle by calling `loadRules()` and display an inline error on the affected rule card using a `ruleError` state keyed by `rule.id` (requirement 7.4)
    - _Requirements: 7.9, 7.4, 7.11_

  - [ ] 7.2 Complete the "Execute Campaign" button behaviour
    - Already implemented via `claimed` state. Verify the `CheckCircle` icon renders alongside "Campaign Sent" and the button is `disabled` when `rec.claimed === true` — add any missing `aria-disabled` and visual opacity
    - Add the empty-state message in the AI Recommendations section for when `recommendations.length === 0` (requirement 7.15)
    - _Requirements: 7.13, 7.14, 7.15_

- [ ] 8. Fix and complete the Reports page
  - [ ] 8.1 Wire the PDF report button to show a browser confirmation dialog in `app/(app)/reports/page.tsx`
    - Replace the existing `alert(...)` call in `handleDownloadPDF` with `window.confirm("PDF report generation is not available in demo mode.")` — the requirement specifies a confirmation dialog, not an alert
    - _Requirements: 8.8_

  - [ ] 8.2 Add empty-state and error-state handling for Reports
    - Wrap `dbService.getDailySummaries` in a try/catch; set an `error` state; render a non-empty error panel within each chart panel when `error` is set (requirement 8.9)
    - When `dailyData.length === 0` after filtering: render an empty-state panel within each chart area and show a descriptive message in the table (requirement 8.9)
    - The ledger table already has an empty-state row — verify the message is non-empty and descriptive
    - _Requirements: 8.9_

  - [ ] 8.3 Fix the Reports CSV export to use `buildDailySummary`-consistent columns and correct share percentages
    - The Ledger Summaries table shows UPI/Card/Cash as raw currency values but requirement 8.6 specifies percentage shares — add computed `upiPct`, `cardPct`, `cashPct` columns to the table rendering and to the CSV export rows
    - Replace the inline CSV header/rows in `handleDownloadCSV` with a dedicated helper that includes all 8 columns from requirement 8.6 (Reporting Date, Total Sales, Transaction Count, Avg Order Value, UPI Share %, Card Share %, Cash Share %, Loyalty Customers)
    - _Requirements: 8.6, 8.7_

- [ ] 9. Fix and complete the Settings page
  - [ ] 9.1 Add missing validations to `app/(app)/settings/page.tsx`
    - Store Profile: add `maxLength={100}` attribute to the Store Branch Name input and enforce it in `handleProfileSave` — show error toast if `storeName.trim().length === 0` or `> 100` characters
    - Add Staff: validate email format with a regex in `handleAddStaff`; check for duplicate email against `staffList`; show descriptive toast per requirement 9.10 (empty name, empty email, invalid format, duplicate email are separate messages)
    - _Requirements: 9.3, 9.4, 9.10_

  - [ ] 9.2 Verify toast notification system meets specification
    - Confirm the toast appears at `position: fixed; bottom: 1.25rem; right: 1.25rem` (bottom-right corner)
    - Confirm auto-dismiss uses `setTimeout(..., 3000)` (3 seconds, already present — verify)
    - Confirm success toast uses `bg-emerald-50 text-emerald-800` and error toast uses `bg-rose-50 text-rose-800` (already present — verify no regressions)
    - _Requirements: 9.15, 9.16_

- [ ] 10. Checkpoint — core logic and data layer complete
  - Ensure all tests pass: `npm run test`
  - Verify in the browser (dev server) that recording a payment updates the loyalty account using the active rule ratio
  - Verify AT_RISK classification fires for a customer with `visitsCount < 3` and last transaction > 30 days ago in MockDb
  - Ask the user if any questions arise before proceeding to UI hardening

- [ ] 11. Complete the Application Shell — Sidebar, Navbar, and responsive layout
  - [ ] 11.1 Implement mobile drawer and sidebar collapse in `components/layout/sidebar.tsx` and `app/(app)/layout.tsx`
    - Confirm the mobile drawer translates from `-translate-x-full` to `translate-x-0` when `isMobileOpen` is true and a backdrop overlay is rendered at `z-40`; clicking the backdrop calls `onMobileClose`
    - Confirm the desktop collapse state toggles between `w-64` (expanded) and `w-16` (icons-only) via the chevron button at the sidebar footer; persist the collapsed state in `useState` (no Zustand needed)
    - Ensure clicking a navigation link inside the mobile drawer calls `onMobileClose` (close the drawer on navigation)
    - _Requirements: 2.3, 2.5_

  - [ ] 11.2 Complete the Notifications bell dropdown in `components/layout/navbar.tsx`
    - Verify the bell icon has a visible colored indicator (e.g., a small `bg-rose-500` dot badge)
    - Verify clicking the bell toggles a dropdown containing at least two hardcoded notification messages
    - _Requirements: 2.10_

- [ ] 12. Complete the Landing Page
  - [ ] 12.1 Audit `app/page.tsx` against all Requirement 1 acceptance criteria
    - Verify `#features`, `#pricing`, `#metrics` anchor links exist and the nav links point to them — currently `#metrics` points to `#metrics` but the nav label says "Why Stitch" — confirm the section `id` matches
    - Verify the hero mock dashboard widget shows daily revenue ≥ ₹10,000 (currently ₹14,850 ✓), loyalty signups ≥ 10 (currently 412 ✓), active promos ≥ 1 (currently 3 ✓)
    - Verify the features grid has exactly 3 cards covering payment checkout, loyalty programs, and AI retention tools (currently present — confirm)
    - Verify the metrics banner has ≥ 3 statistics (currently 4 ✓)
    - Verify the pricing section has ≥ 3 tiers each with name, price, ≥ 3 features, and a CTA (currently present — confirm)
    - Verify the footer contains `© {year} StitchPay` (currently present ✓)
    - _Requirements: 1.1–1.9_

- [ ] 13. Apply the Visual Design System consistently
  - [ ] 13.1 Audit and apply design system tokens across all pages
    - Verify `shadow-soft` (2px tight + 12px wide at 5% opacity) and `border-light` token are applied to all KPI stat cards, report summary cards, and modal containers — check `globals.css` for the `shadow-soft` definition and apply to any card missing it
    - Verify rounded corners: `rounded-md` (8px) on all buttons and inputs; `rounded-xl` (12px) on all card containers; `rounded-full` on status badges and tier chips — fix any inconsistencies
    - Verify all interactive buttons have `active:scale-[0.98]` on the active/pressed state
    - Verify all input `focus` states apply `focus:border-primary focus:ring-1 focus:ring-primary/10`
    - _Requirements: 11.6, 11.7, 11.8, 11.9_

  - [ ] 13.2 Apply tabular-figures numeric rendering to all currency and numeric KPI displays
    - Ensure the `font-numeric` CSS class is applied to every currency value in data tables and KPI cards across all pages (`dashboard`, `transactions`, `customers`, `reports`)
    - _Requirements: 11.5_

- [ ] 14. Responsive layout audit — tablet and mobile breakpoints
  - [ ] 14.1 Verify KPI card grids stack to single column on mobile
    - On `dashboard` and `reports` pages: confirm `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4` (or equivalent) so cards stack at < 768px
    - On `customers` page: confirm segment tab grid stacks at < 768px
    - _Requirements: 11.1, 11.2_

  - [ ] 14.2 Verify the Sidebar hides on mobile and is replaced by a menu button
    - In `app/(app)/layout.tsx`: confirm `Sidebar` is hidden with `hidden md:flex` (or `hidden lg:flex`) at mobile widths and the Navbar hamburger button is visible at < 768px
    - _Requirements: 11.1, 11.2, 2.3_

- [ ] 15. Final checkpoint — full requirements coverage
  - Run `npm run test` and confirm all tests pass
  - Walk through each requirement's acceptance criteria against the live dev server
  - Ensure all requirements are met; ask the user if questions arise

---

## Notes

- Tasks marked with `*` are optional test/audit sub-tasks and can be skipped for a faster MVP
- Tasks 1 and 2 are hard prerequisites for the property-based tests in task 2.4, 3.1, 3.2 — do not reorder them
- The design document explicitly documents a "known gap" that `seed.ts` is unimplemented; task 10 validation uses the MockDb path only
- The Navbar reads `mockDb.getStores()` directly (documented gap in design) — this is not fixed in these tasks as it would require additional architectural changes beyond the spec scope
- All CSV exports use the `data:text/csv` URI + programmatic `<a>` pattern already present — no server round-trips needed
- Property-based tests require the pure functions extracted in task 1 to be importable; do not write PBT tests before task 1 is complete

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "3"] },
    { "id": 2, "tasks": ["2.4", "3.1", "4.1", "4.2", "5.1", "5.2", "6.1", "7.1", "7.2", "8.1", "8.2", "8.3", "9.1", "9.2", "11.1", "11.2", "12.1", "13.2", "14.1", "14.2"] },
    { "id": 3, "tasks": ["3.2", "5.3", "6.2", "13.1"] }
  ]
}
```
