# StitchPay — Remediation Plan (staged)

This turns the findings in `AUDIT-FEATURES.md` into an ordered set of **remediation stages (R1–R7)**, each with a Job To Be Done, a clear what/why/how, and the exact audit items it closes. Stages are ordered by user impact and dependency: fix what makes the app feel broken first, then correctness, then completeness, then polish.

**How this fits the master plan:** these are the substance of master **Stage 4 — Fix features & correctness bugs**, with one exception — **R1 is pulled forward** to run now (on mock data) because it's the most visible defect and needs no database. Items that only exist on the Prisma path (atomic writes) are done alongside master **Stage 3 (Supabase)**; everything else is mock-testable immediately and then mirrored into the Prisma path.

---

## R1 — Session & persistence (stop the bleeding)

**JTBD:** *When I record a payment (or refresh the page), I stay logged in and my entry sticks — the app doesn't throw me out or lose my work.*

**Why first:** this is the single most visible defect. Today, recording a payment triggers a full page reload that logs the user out (auth state isn't persisted) and, on the mock DB, discards the new record. Everything else is moot if the core "record a sale" flow feels broken.

**What / How:**
- Remove `window.location.reload()` from the Record-Payment modal; refresh data in-place instead (a store-level "data version" signal that pages re-fetch on, or `router.refresh()` once server-side).
- Persist auth identity in Zustand (`persist` middleware) so a reload never logs the user out.

**Closes:** C1. **Runs:** now, on mock.

---

## R2 — Input validation & guards

**JTBD:** *When I type data into any form, the app catches bad input before it saves, so my records stay trustworthy.*

**Why:** several forms accept invalid data that then pollutes the ledger and loyalty math. Validation is cheap, high-value, and independent of the database.

**What / How:**
- Add-Customer: require exactly 10 digits for phone; inline error, block submit (H-cust-1).
- Record-Payment: enforce the ₹0.01–₹999,999.99 ceiling (M-modal-1); use a single ₹0.01 tolerance for split-matching in both the submit check and the button-disable/label logic (M-modal-2).
- Loyalty rule editor: require ratio > 0 and min-purchase ≥ 0 (M-loy-1).
- Add-Staff: validate email format and reject an email already in use (M-set-1; add a uniqueness check to the mock `addUser`).

**Closes:** H-cust-1, M-modal-1, M-modal-2, M-loy-1, M-set-1. **Runs:** now, on mock.

---

## R3 — Business-logic integrity (loyalty & transactions)

**JTBD:** *When a sale is recorded, the loyalty reward and the running totals are computed correctly and can never half-save.*

**Why:** the loyalty rules engine is currently decorative (points are a fixed formula), and the multi-step write can leave inconsistent data. This is the core value of the product working correctly.

**What / How:**
- Compute points from the active `POINTS` rule's ratio and honour its min-purchase; apply CASHBACK and VISIT rules to the loyalty account too (C2).
- Wrap the transaction + loyalty + segment + daily-summary writes in a single `prisma.$transaction` on the Prisma path (C3).
- Implement the `AT_RISK` segment branch (last tx > 30 days) alongside the recompute (carried from the earlier audit).

**Closes:** C2, C3 (+ AT_RISK). **Runs:** C2/segment now on mock; C3 with master Stage 3 (Supabase/Prisma).

---

## R4 — Reports accuracy

**JTBD:** *When I read a report, the date range, the numbers, and the exports reflect what actually happened.*

**Why:** the reports page has the most spec drift — a manager making decisions off it would be misled (e.g. "Last 7 Days" actually spans 10 days and hides zero-sales days).

**What / How:**
- Make the range **calendar-day-based**, generating one row/point per day in the window and filling zero-days with zeros (M-rep-1).
- Render the ledger "Share" columns as **percentages**, not rupee amounts (M-rep-2).
- Make the PDF button show the exact spec dialog: "PDF report generation is not available in demo mode." (M-rep-3).
- Fix the "Loyalty Customers" column to count distinct loyalty customers with ≥1 tx that day (M-rep-4).
- Add chart empty-states, one-decimal share %, and "—" AOV for zero-count days (L-rep-1).

**Closes:** M-rep-1..4, L-rep-1. **Runs:** now, on mock.

---

## R5 — Resilience & exports

**JTBD:** *When something fails to load or I export a file, the app tells me the truth and the file isn't corrupted.*

**Why:** silent failures erode trust, and a single comma in a customer name currently breaks CSV files.

**What / How:**
- Add real error states (a message in the affected panel; don't render a table/cards as if empty) to Dashboard, Transactions, and Customers fetch failures (C4).
- Escape CSV fields (quote values, double internal quotes) in Transactions and Reports exports (C5).
- Render transaction IDs as first-8-chars + "…" so it's readable and works for Supabase UUIDs (M-tx-1).

**Closes:** C4, C5, M-tx-1. **Runs:** now, on mock.

---

## R6 — CRUD completeness & tenancy polish

**JTBD:** *When I manage my customers and staff, I can edit and remove records — and I never see another merchant's data anywhere on screen.*

**Why:** closes the CRUD gaps the earlier audit flagged and removes the last visible cross-tenant leak (hardcoded names).

**What / How:**
- Derive Dashboard "tips" and Loyalty "recommendations" from the **active store's real customers** (or clearly label them illustrative) so no Merchant-A names show for Merchant B (C7).
- Add `updateCustomer` / `deleteCustomer` + UI (M-cust-1).
- Add staff edit + a per-store assignment picker, and a store-delete UI; add `maxLength=100` to the profile name (M-set-2, L-set-1).
- Mirror every new service method in both the mock and Prisma paths.

**Closes:** C7, M-cust-1, M-set-2, L-set-1. **Runs:** on mock now, mirrored into Prisma at master Stage 3.

---

## R7 — Analytics & cosmetic polish

**JTBD:** *When I glance at trends and empty screens, they're real and self-explanatory, not decorative placeholders.*

**Why:** lowest impact; safe to do last.

**What / How:**
- Replace hardcoded KPI/Report trend percentages with values computed vs the prior window (C6).
- Tighten the Transactions date-window math to exact day boundaries (L-tx-1).
- Add the remaining empty-states (loyalty rules list, recommendations) (L-loy-1).

**Closes:** C6, L-tx-1, L-loy-1. **Runs:** any time; last.

---

## Sequencing at a glance

| Order | Remediation stage | When (vs master plan) |
|-------|-------------------|------------------------|
| 1 | R1 — Session & persistence | **Now** (pulled forward) |
| 2 | R2 — Validation & guards | Now / Stage 4 |
| 3 | R3 — Loyalty & tx integrity | C2 now; C3 with Stage 3 (Supabase) |
| 4 | R4 — Reports accuracy | Stage 4 |
| 5 | R5 — Resilience & exports | Stage 4 |
| 6 | R6 — CRUD & tenancy polish | Stage 4; Prisma mirror in Stage 3 |
| 7 | R7 — Cosmetic polish | Last |

Then master **Stage 5 (real login)** and **Stage 6 (QA & proof)** close out the project.

## Traceability (audit item → stage)

- **R1:** C1
- **R2:** H-cust-1, M-modal-1, M-modal-2, M-loy-1, M-set-1
- **R3:** C2, C3, AT_RISK
- **R4:** M-rep-1, M-rep-2, M-rep-3, M-rep-4, L-rep-1
- **R5:** C4, C5, M-tx-1
- **R6:** C7, M-cust-1, M-set-2, L-set-1
- **R7:** C6, L-tx-1, L-loy-1
