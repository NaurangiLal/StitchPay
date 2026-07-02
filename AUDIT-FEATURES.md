# StitchPay — Feature & Edge-Case Audit (Dashboard → Settings)

Every page and the Record-Payment modal were read in full and checked against the spec (`.kiro/specs/.../requirements.md`) and the new multi-tenant behaviour. Findings are severity-tagged:

- 🔴 **High** — breaks functionality, data integrity, or tenant isolation.
- 🟡 **Medium** — spec violation or missing validation; wrong-but-not-catastrophic.
- 🟢 **Low** — cosmetic or minor deviation.

---

## Cross-cutting issues (affect multiple pages)

**🔴 C1 — `window.location.reload()` logs the user out and wipes new data.**
The Record-Payment modal calls `window.location.reload()` after a successful save. Zustand auth state (`isLoggedIn`) is not persisted, so a full reload resets it to `false` → the auth guard bounces the user to `/login`. On the mock DB it's worse: the reload also rebuilds the in-memory seed, so the transaction the user just recorded **disappears**. Net effect in demo mode: *record a payment → get logged out → the payment is gone.*

**🔴 C2 — Loyalty points ignore the configured reward rules.** Points are always `floor(amount/10)`; the store's active `POINTS`/`CASHBACK`/`VISIT` rules are never read. The entire Loyalty rules engine has no effect on transactions. (Confirmed in prior audit; still open.)

**🔴 C3 — `addTransaction` is not atomic.** Four sequential writes (transaction, loyalty, segment, daily-summary) with no DB transaction; a mid-way failure leaves half-updated data. (Prisma path.)

**🟡 C4 — Fetch failures show no error message.** Dashboard, Transactions, and Customers all `catch { console.error }` and then render an *empty state*, not an error. Spec requires a visible error message and (for Transactions/Customers) *not* rendering the table/cards on fetch failure (Req 4.9, 5.12, 6.10).

**🟡 C5 — CSV export is not escaped.** Transactions and Reports build CSV by naive `join(',')`. A customer name containing a comma (or newline/quote) corrupts the columns. Needs field quoting/escaping.

**🟢 C6 — Hardcoded "trend" numbers.** Dashboard KPI trends (+14.2%, +8.5%, …) and the Reports "+12% vs prev. period" are constants, not computed vs the prior window (Req 4.2).

**🟡 C7 — Hardcoded customer names leak across tenants.** The Dashboard "Loyalty & Retention Tips" and the Loyalty "AI Recommendations" hardcode Merchant A customers (Kabir Singh, Vihaan Gupta, Ananya Iyer). When acting as **Merchant B**, these Merchant-A names still show — a visible break of the isolation we just built.

---

## Dashboard (`/dashboard`)

**Works:** four KPIs compute correctly (Total Sales, Tx Count, AOV with divide-by-zero guard, Repeat Rate with 0-customer guard); revenue area chart, payment-split donut, recent-activity list, all with empty-states; re-fetches on store change.

- 🔴 C7 (hardcoded A customers in tips).
- 🟢 C6 (fake KPI trends).
- 🟡 C4 (no error panel on fetch failure — Req 4.9).
- 🟢 Recent-activity shows top 5 of completed txs sorted desc — correct, but relies on `getTransactions` ordering; fine today.

## Record-Payment Modal

**Works:** customer selector scoped to active store + Anonymous option; SPLIT reveals UPI/Cash/Card fields; real-time allocation total; submit disabled while split ≠ total; success state.

- 🔴 C1 (reload logout + data loss).
- 🔴 C2 (points ignore rules).
- 🟡 **M-modal-1 — no upper bound.** Amount validates `>0` and non-NaN but not the ₹999,999.99 ceiling (Req 3.3).
- 🟡 **M-modal-2 — split match uses exact float equality.** Button disable uses `splitDiff !== 0` and the "Matched" label uses `=== 0`, while the submit handler uses a `> 0.01` tolerance. Floating-point splits (e.g. 33.33×3) can leave the button stuck disabled though within tolerance (Req 3.7 allows ₹0.01).
- 🟢 On submit failure the modal correctly stays open with an inline error.

## Transactions (`/transactions`)

**Works:** store-scoped fetch sorted desc; search by name/ID (case-insensitive, no min length); Mode/Status/Date filters compose; audit modal with per-method breakdown, total, status, points; Export disabled when empty; status/method badge colours.

- 🟡 **M-tx-1 — ID column not spec-form.** Shows `#` + numeric suffix via `replace('tx-uuid-','')`. Spec wants first-8-chars + "…". For Supabase UUIDs the replace does nothing, so the full UUID renders untrimmed.
- 🟡 C5 (CSV not escaped).
- 🟡 C4 (fetch failure renders empty table instead of an error, and still renders the table — Req 5.12).
- 🟢 **L-tx-1 — Date filter is approximate.** "Last 7 Days" uses `ceil(abs(now-tx)/day) <= 7` and `Math.abs`, so boundary/future-dated rows can slip in. Minor.
- 🟢 Empty-state message doesn't name the active filters or offer "clear filters" (Req 5.11).

## Customers (`/customers`)

**Works:** store-scoped cards; segment tabs with live counts; search by name/phone/email; tier chips per tier; add-customer creates NEW + BRONZE loyalty account; refreshes without full reload (good — no logout bug here).

- 🔴 **H-cust-1 — Phone not validated to 10 digits.** Add-customer only checks name & phone are non-empty. Spec 6.7 requires exactly 10 digits or inline error + no submit. Currently "abc" or "12" is accepted.
- 🟡 C4 (fetch failure shows empty-state, not error — Req 6.10).
- 🟡 **M-cust-1 — No Edit/Delete.** CRUD is create/read only; no `updateCustomer`/`deleteCustomer` (Stage 4 scope).
- 🟢 Email format not validated beyond the browser's `type=email`.

## Loyalty (`/loyalty`)

**Works:** store-scoped rules; type icons (coins/percent/calendar); toggle active; edit populates form; new-rule empty form; context-sensitive ratio labels; upsert closes editor + refresh; on failure keeps editor open with values; recommendations "Execute Campaign" → "Campaign Sent" + disabled; editor empty-state prompt.

- 🔴 C7 (hardcoded A customers in recommendations).
- 🟡 **M-loy-1 — Weak rule validation.** Checks name non-empty and ratio/min are numbers, but **not** ratio > 0 or min ≥ 0 (Req 7.9). A rule with ratio `0` or `-5`, or a negative minimum, saves successfully.
- 🟡 **M-loy-2 — Toggle failure not handled.** On toggle-persist failure it only `console.error`s; spec 7.4 wants the toggle reverted + an inline error on that card.
- 🟢 **L-loy-1** — Stores with no rules (e.g. Verma Express) show a blank list with no empty-state; recommendations have no empty-state path (always 3 hardcoded).

## Reports (`/reports`)

**Works:** four aggregate KPIs (with AOV guard); dual-axis line chart; stacked payment bar chart; ledger table; CSV export; re-fetch on range change.

- 🟡 **M-rep-1 — Range is record-based, not date-based.** `summaries.slice(-N)` takes the last N *records*. Verified: "Last 7 Days" actually spans **10 calendar days**, and **10 zero-revenue days are dropped** between the first and last summary. Spec 8.1/8.4/8.5 want one point *per calendar day* including zero-days.
- 🟡 **M-rep-2 — Share columns show ₹, not %.** The ledger's "UPI/Card/Cash Share" columns render `formatCurrency(revenue)` (rupee amounts) though headers say "Share (%)". Spec 8.6 wants percentages.
- 🟡 **M-rep-3 — PDF button shows the wrong message.** It `alert()`s "Report PDF Generation Triggered! Downloading file…", implying success. Spec 8.8 mandates the exact text "PDF report generation is not available in demo mode."
- 🟡 **M-rep-4 — "Loyalty Customers" column** uses `repeatCustomerCount` (a different, and currently seed-approximated, metric) instead of "distinct loyalty customers with ≥1 tx that day" (Req 8.6).
- 🟢 **L-rep-1** — Charts have no empty-state message when the range is empty (Req 8.9); only the table does. AOV shows ₹0 rather than "—" for zero-count days. Payment-share KPI uses `.toFixed(0)` (spec wants one decimal). CSV columns differ from the table.

## Settings (`/settings`)

**Works:** five tabs (Stores tab owner-only); store profile save w/ toast; payments toggles w/ toast; staff table (merchant-scoped now); add staff; delete staff blocked at last member; integrations toggles; create-store with validation, loading state, and instant switcher update; toasts bottom-right, 3s, green/rose.

- 🟡 **M-set-1 — Staff email not validated / duplicates allowed.** Add-staff checks name & email non-empty only. Spec 9.10 wants valid email format **and** rejection of an email already in use. The mock `addUser` does not enforce uniqueness, so duplicates save silently (Prisma would throw a generic failure).
- 🟡 **M-set-2 — No Edit staff / no role change** (`updateUser` missing); new staff are auto-assigned to the current store with no per-store picker UI yet.
- 🟢 **L-set-1** — Store-profile "Branch Name" has no `maxLength=100` on the profile tab (the create-store tab does). Delete-store exists in the service but has no UI.

---

## Rectification plan (prioritised, mapped to stages)

**Tier 1 — correctness/UX blockers (do first, mostly Stage 4):**
1. **C1** Replace the modal's `window.location.reload()` with a state refresh (re-fetch via a store-level "refresh" signal or `router.refresh()` once server-side), and/or persist auth in Zustand (`persist` middleware) so a reload never logs the user out. *This is the single most user-visible bug.*
2. **C2** Compute loyalty points from the active `POINTS` rule ratio (and honour min-purchase); apply CASHBACK/VISIT rules too.
3. **C3** Wrap `addTransaction` writes in `prisma.$transaction` (Prisma path).
4. **H-cust-1** Enforce 10-digit phone on Add Customer.
5. **M-loy-1 / M-set-1** Add the missing validations (ratio > 0, min ≥ 0; staff email format + uniqueness).

**Tier 2 — spec-alignment (Stage 4):**
6. **M-rep-1** Rebuild the reports range as calendar-day-based, filling zero-days.
7. **M-rep-2/3/4** Share columns → %, fix the PDF dialog text, fix the Loyalty-Customers metric.
8. **M-modal-1/2** Add the ₹999,999.99 ceiling; use a ₹0.01 tolerance consistently for split match.
9. **M-tx-1** Render the transaction ID as first-8-chars + "…".
10. **C4** Add real error states to Dashboard/Transactions/Customers fetch failures.
11. **C5** Escape CSV fields.

**Tier 3 — tenancy polish & completeness:**
12. **C7** Make Dashboard tips and Loyalty recommendations derive from the *active store's* real customers (or clearly mark them illustrative) so nothing cross-tenant shows.
13. **M-cust-1 / M-set-2 / L-set-1** Add Customer edit/delete, staff edit + store-assignment UI, store-delete UI, profile-name maxLength.

**Tier 4 — cosmetic (any time):**
14. **C6** Compute real trend deltas; **L-tx-1** exact date-window math; **L-loy-1 / L-rep-1** add missing empty-states.

Nothing here blocks the Supabase move (Stage 3); most fixes land cleanly in **Stage 4 — Fix features & correctness bugs**. The one I'd pull forward is **C1**, because it makes the app feel broken the moment you record a payment.
