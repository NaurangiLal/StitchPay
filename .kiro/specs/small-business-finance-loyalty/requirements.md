# Requirements Document

## Introduction

StitchPay is a full-featured small business finance and loyalty platform built as a Next.js 15 web application. It targets Indian small business owners (retailers, cafes, kiosks) who need a unified tool to record multi-mode payments (UPI, card, cash, split), analyze store performance through charts and KPI dashboards, manage a customer registry with intelligent segmentation, run loyalty reward programs (points, cashback, visit-based), and download business reports. The platform is production-quality SaaS, using Prisma ORM with a PostgreSQL database backend and a fully functional in-memory mock database fallback for demo mode. The visual design follows the Stitch design system — Corporate Modern with Soft Edge — anchored by Teal 600 as the primary action color.

---

## Glossary

- **Platform**: The StitchPay Next.js 15 web application.
- **Merchant**: The business owner account that owns one or more Stores.
- **Store**: A physical or virtual branch of the Merchant (e.g., "Samosa Hub — Sector 62").
- **User**: A staff member (OWNER, MANAGER, CASHIER) associated with a Merchant.
- **Transaction**: A single bill/payment event at a Store, consisting of one or more PaymentMethods.
- **PaymentMethod**: A component of a Transaction specifying the mode (UPI, CASH, CARD) and the amount paid via that mode.
- **Split Payment**: A Transaction where two or more PaymentMethods together sum to the total Transaction amount.
- **Customer**: A person registered in a Store's loyalty registry (has a name, phone, optional email, segment, and LoyaltyAccount).
- **LoyaltyAccount**: A per-Customer record tracking points balance, cashback balance, visit count, and loyalty tier (BRONZE, SILVER, GOLD).
- **Segment**: A classification of a Customer based on purchase behavior: NEW, REPEAT, HIGH_SPENDER, AT_RISK.
- **RewardRule**: A configurable earning policy for a Store: POINTS (per ₹ spent), CASHBACK (% of spend), or VISIT (flat points per visit).
- **Redemption**: A record of a Customer redeeming points or cashback from their LoyaltyAccount.
- **DailySummary**: A pre-aggregated per-store, per-day record of revenue, transaction count, and per-method revenue breakdowns.
- **KPI Card**: A dashboard widget displaying a single key performance indicator (e.g., Total Sales, Transaction Count).
- **Dashboard**: The `/dashboard` route displaying KPI Cards, revenue trend charts, payment split chart, and recent activity.
- **Transactions Ledger**: The `/transactions` route displaying a filterable, searchable table of all Transactions.
- **Customers Registry**: The `/customers` route displaying Customer cards with segment, contact info, and LoyaltyAccount summary.
- **Loyalty Page**: The `/loyalty` route for configuring RewardRules and viewing AI retention recommendations.
- **Reports Page**: The `/reports` route for date-filtered analytics charts and a ledger summary table.
- **Settings Page**: The `/settings` route for configuring Store profile, payment preferences, staff access, and integrations.
- **Record Payment Modal**: A global modal accessible from the Navbar for creating new Transactions.
- **MockDb**: An in-memory JavaScript object that serves as a database fallback when no PostgreSQL DATABASE_URL is configured.
- **dbService**: A unified service layer that transparently routes data operations to either Prisma (PostgreSQL) or MockDb.
- **Sidebar**: The persistent left-side navigation panel listing all primary routes.
- **Navbar**: The top application bar with the store switcher, Record Payment CTA, notifications, and user switcher.
- **Create Store**: The act of adding a new Store branch for the current Merchant — distinct from editing an existing Store's profile. A newly created Store is immediately associated with the Merchant and becomes selectable in the Navbar Store Switcher.
- **Store_Creator**: The UI form component rendered within the Settings Page that accepts store details (name, address, phone) and invokes `dbService.createStore()` to persist the new Store.

---

## Requirements

### Requirement 1: Landing Page

**User Story:** As a prospective merchant, I want to view a polished marketing landing page at the root URL, so that I can understand the platform's value and navigate to the dashboard.

#### Acceptance Criteria

1. THE Platform SHALL render the landing page at the `/` route without requiring authentication.
2. THE Platform SHALL display a sticky header with the StitchPay brand logo, navigation links (Features, Pricing, Why Stitch) that scroll to their respective sections on the same page, and a "Merchant Console" CTA button that navigates to `/dashboard`.
3. THE Platform SHALL display a hero section with a headline, subtitle, a primary CTA button labeled "Launch Dashboard" that navigates to `/dashboard`, and a secondary CTA button labeled "Explore Features" that scrolls to the features section.
4. THE Platform SHALL display a mock dashboard preview widget in the hero section showing three static KPI values: a daily revenue figure ≥ ₹10,000, a loyalty signups count ≥ 10, and an active promos count ≥ 1.
5. THE Platform SHALL display a features grid containing exactly three feature cards with titles and descriptions covering: (a) payment checkout, (b) loyalty programs, and (c) AI retention tools.
6. THE Platform SHALL display a metrics banner containing at least three aggregate platform-level statistics with numeric values and labels.
7. THE Platform SHALL display a pricing section containing at least three tiers (free, growth, enterprise), where each tier card shows: a plan name, a price, a list of at least three features, and a CTA button.
8. THE Platform SHALL display a footer section containing copyright text that includes the current year and the "StitchPay" brand name.
9. WHEN a user clicks the "Launch Dashboard" CTA, the "Merchant Console" button, or any other navigation element explicitly linking to the dashboard, THE Platform SHALL navigate the browser to `/dashboard`.

---

### Requirement 2: Application Shell Layout

**User Story:** As a store operator, I want a persistent navigation shell surrounding all app pages, so that I can navigate between sections quickly and access global actions without leaving my current page.

#### Acceptance Criteria

1. THE Platform SHALL render a persistent Sidebar containing navigation links to Dashboard, Transactions, Customers, Loyalty Program, Reports, and Settings.
2. THE Platform SHALL render a persistent Navbar at the top of the application containing: a hamburger menu button (visible on mobile), a Store Switcher dropdown, a "Record Payment" CTA button, a Notifications bell, and a User Switcher dropdown.
3. WHEN the viewport width is below 768px, THE Platform SHALL hide the Sidebar, replace it with a slide-in drawer, and dismiss the drawer when the user clicks the backdrop overlay or a navigation link inside it.
4. WHEN a navigation link in the Sidebar is active (matching the current route), THE Platform SHALL apply the primary brand background color and white text to that link, and SHALL NOT apply that styling to any inactive links.
5. THE Sidebar SHALL default to an expanded state on desktop (≥ 1024px) and SHALL support a collapsed state (icons only) toggled by a chevron button at the sidebar footer.
6. THE Store Switcher dropdown SHALL list all Stores associated with the Merchant and update the `currentStoreId` in global state when a different Store is selected.
7. WHEN a Store is selected in the Store Switcher, THE Platform SHALL reflect data for the selected Store on the current page without requiring a page navigation.
8. THE User Switcher dropdown SHALL list all Users associated with the Merchant and update the `currentUserId` in global state when a different User is selected.
9. WHEN the "Record Payment" button in the Navbar is clicked, THE Platform SHALL open the Record Payment Modal.
10. THE Notifications bell SHALL display a visible colored indicator on the bell icon and reveal a dropdown containing at least two notification messages when clicked.

---

### Requirement 3: Record Payment Modal

**User Story:** As a cashier, I want to quickly record a new payment in a modal overlay from any page, so that I can log transactions without navigating away from my current workflow.

#### Acceptance Criteria

1. THE Record_Payment_Modal SHALL be accessible from any page in the application via the Navbar CTA button.
2. THE Record_Payment_Modal SHALL contain a Customer selector (dropdown) populated with Customers from the currently active Store, with an "Anonymous Customer" option for walk-in sales.
3. THE Record_Payment_Modal SHALL contain a required Transaction Amount field accepting positive decimal values between ₹0.01 and ₹999,999.99 in Indian Rupees.
4. THE Record_Payment_Modal SHALL contain a Payment Mode selector with options: UPI, CASH, CARD, and SPLIT.
5. WHEN "SPLIT" is selected as the Payment Mode, THE Record_Payment_Modal SHALL reveal individual amount fields for UPI, CASH, and CARD portions, each accepting values ≥ ₹0.00, with at least one portion > ₹0.00.
6. WHILE the Payment Mode is "SPLIT", THE Record_Payment_Modal SHALL compute and display a running split allocation total in real time, indicating whether it matches, falls short of, or exceeds the total Transaction amount.
7. IF the Payment Mode is "SPLIT" and the sum of split amounts does not equal the Transaction amount within ₹0.01 tolerance, THEN THE Record_Payment_Modal SHALL disable the submit button and display a validation error message showing the exact discrepancy amount.
8. IF the Transaction Amount field is empty, contains a non-numeric value, or is outside the ₹0.01–₹999,999.99 range, THEN THE Record_Payment_Modal SHALL display an inline validation error and SHALL NOT submit the form.
9. WHEN the form is submitted with a valid amount, a valid payment mode, and all split amounts valid (if applicable), THE Platform SHALL persist the Transaction via dbService and display a success confirmation state inside the modal.
10. WHEN a Transaction is successfully recorded with a linked Customer, THE Platform SHALL update that Customer's LoyaltyAccount by incrementing points balance (applying the active POINTS RewardRule ratio), incrementing visit count by 1, and recalculating tier (BRONZE < 300 pts, SILVER 300–999 pts, GOLD ≥ 1000 pts) via dbService.
11. IF the form submission fails due to a database error, THEN THE Record_Payment_Modal SHALL display an inline error message without closing.
12. WHEN the user clicks the backdrop, the X button, or the Cancel button, AND no submission is in progress, THE Record_Payment_Modal SHALL close and reset the form to its initial state.

---

### Requirement 4: Dashboard

**User Story:** As a store owner, I want a real-time overview of my store's financial performance and customer loyalty health on a single page, so that I can make fast operational decisions.

#### Acceptance Criteria

1. THE Dashboard SHALL display four KPI cards: Total Sales (sum of completed transaction amounts), Transaction Count (count of completed transactions), Average Order Value (Total Sales ÷ Transaction Count, displayed as ₹0 when Transaction Count is 0), and Repeat Customer Rate (count of customers with ≥ 2 completed transactions ÷ count of distinct customers with ≥ 1 completed transaction × 100, displayed as 0% when no customers have transactions).
2. EACH KPI card SHALL display the metric value, a trend indicator showing the percentage change vs. the prior 30-day window, a description label, and an icon.
3. THE Dashboard SHALL display a Revenue Trend area chart plotting daily revenue over the past 15 DailySummary records, with smooth monotone interpolation, teal primary series color, and gradient fill.
4. THE Dashboard SHALL display a Payment Mode Split donut chart showing the proportional volume breakdown among UPI, Card, and Cash, with teal, blue, and slate series colors respectively, and a legend with percentages.
5. THE Dashboard SHALL display a Recent Store Activity panel listing up to the 5 most recent completed Transactions, each showing customer name (or "Anonymous Customer"), timestamp, payment method(s), amount, and loyalty points earned.
6. THE Dashboard SHALL display a Loyalty & Retention Tips panel with at least two static insight cards: one for high-spending customers and one for at-risk customers, with a link to `/loyalty`.
7. WHILE the Dashboard is loading data from dbService, THE Platform SHALL display a centered spinner and a non-empty loading message that identifies the operation in progress.
8. IF zero completed Transactions exist for the active Store, THEN THE Dashboard SHALL display a non-empty empty-state message within the affected chart or KPI card area instead of a chart or zero value.
9. IF a data-fetch operation for the active Store fails, THEN THE Dashboard SHALL display a non-empty error message within the affected panel indicating the failure.
10. WHEN `currentStoreId` changes, THE Dashboard SHALL clear all existing KPI and chart data and re-fetch data for the newly selected Store.

---

### Requirement 5: Transactions Ledger

**User Story:** As a store manager, I want to view, search, and filter all store transactions in a tabular ledger, so that I can audit payment records and investigate discrepancies.

#### Acceptance Criteria

1. THE Transactions_Ledger SHALL fetch and display all Transactions for the active Store, sorted by `createdAt` descending.
2. THE Transactions_Ledger SHALL display the following columns: Transaction ID (first 8 characters followed by "…"), Date & Time, Customer Name (or "Anonymous Customer" if customerId is null), Amount, Payment Mode (with split indicator), Status, Loyalty Points Earned, and an Action column.
3. THE Transactions_Ledger SHALL provide a text search field that filters Transactions by customer name or transaction ID substring on each keystroke, case-insensitively, with no minimum character threshold.
4. THE Transactions_Ledger SHALL provide a Payment Mode filter dropdown with options: All Modes, UPI, CARD, CASH, Split Modes.
5. THE Transactions_Ledger SHALL provide a Status filter dropdown with options: All Status, Completed, Pending, Failed.
6. THE Transactions_Ledger SHALL provide a Date Range filter dropdown with options: All Dates, Today, Last 7 Days, Last 30 Days.
7. WHEN any filter changes, THE Transactions_Ledger SHALL apply all active filters simultaneously and update the visible rows without a page reload.
8. WHEN a table row or the Action eye icon is clicked, THE Transactions_Ledger SHALL open a Payment Audit Record modal for that Transaction showing: customer name (or "Anonymous Customer"), date, status badge, per-method payment type and amount, total amount, and loyalty points awarded.
9. WHEN the "Export CSV" button is clicked AND at least one Transaction is visible, THE Platform SHALL generate and download a CSV file containing all currently filtered transactions.
10. IF no Transactions are visible after filtering, THEN THE Platform SHALL disable the "Export CSV" button.
11. IF no Transactions match the active filters, THEN THE Transactions_Ledger SHALL display an empty-state panel with a non-empty message indicating no matches, referencing the active filters, and suggesting a next action (e.g., clear filters).
12. IF the initial Transaction fetch for the active Store fails, THEN THE Transactions_Ledger SHALL display a non-empty error message and SHALL NOT render the table.
13. Status badges SHALL use color-coded pill styling: green for COMPLETED, amber for PENDING, rose for FAILED.
14. Payment method badges SHALL use color-coded styling: teal for UPI, sky-blue for CARD, slate for CASH, and a "Split" secondary badge for multi-method transactions.

---

### Requirement 6: Customers Registry

**User Story:** As a store manager, I want to view and manage my loyalty customer roster with segment filtering, so that I can identify high-value members and take targeted retention actions.

#### Acceptance Criteria

1. THE Customers_Registry SHALL fetch and display all Customers for the active Store, each rendered as a card showing: name, customer ID, segment badge, phone, email (or the placeholder text "No email registered"), the customer's registration date, and the customer's LoyaltyAccount data.
2. THE Customers_Registry SHALL display segment summary tabs at the top: All Members, High Spenders, Repeat Visits, New Members, At Risk — each showing the count of Customers in that segment.
3. WHEN a segment tab is clicked, THE Customers_Registry SHALL filter the visible Customer cards to only that segment.
4. THE Customers_Registry SHALL provide a text search field that filters Customers by name, phone, or email substring.
5. THE Customers_Registry SHALL display each Customer's LoyaltyAccount data: points balance, cashback balance, visit count, and a tier chip rendered with a fixed style per tier value (BRONZE, SILVER, GOLD), where each tier uses a visually distinct background and text color.
6. WHEN the "Add Customer" button is clicked, THE Customers_Registry SHALL open an inline modal form with required Name and Phone fields, and an optional Email field.
7. IF the Add Customer form is submitted with an empty Name field, an empty Phone field, or a Phone value that is not exactly 10 digits, THEN THE Customers_Registry SHALL display an inline validation error and SHALL NOT submit.
8. WHEN a valid Add Customer form is submitted, THE Platform SHALL persist the new Customer via dbService with a NEW segment and create an associated LoyaltyAccount with pointsBalance = 0, cashbackBalance = 0, visitsCount = 1, and tier = BRONZE, then refresh the registry without a full page reload.
9. IF no Customers match the search or segment filter, THEN THE Customers_Registry SHALL display an empty-state panel.
10. IF the initial Customer fetch for the active Store fails, THEN THE Customers_Registry SHALL display a non-empty error message and SHALL NOT render the customer cards.

---

### Requirement 7: Loyalty & Promotions

**User Story:** As a store owner, I want to configure reward earning rules and act on AI-generated retention recommendations, so that I can grow customer loyalty and reduce churn.

#### Acceptance Criteria

1. THE Loyalty_Page SHALL fetch and display all RewardRules for the active Store, each rendered as a card showing rule name, type badge, earn rate description, and active/inactive status toggle.
2. THE Loyalty_Page SHALL display reward type icons distinctly: coins icon for POINTS, percent icon for CASHBACK, calendar icon for VISIT.
3. WHEN the active/inactive toggle on a RewardRule card is clicked, THE Platform SHALL persist the toggled `isActive` state via dbService and re-render the rule card to reflect the new state.
4. IF persisting the toggled state via dbService fails, THEN THE Platform SHALL revert the toggle to its previous state and display an inline error message on that rule card.
5. WHEN the "Edit Rule" button on a RewardRule card is clicked, THE Platform SHALL populate the rule editor sidebar form with that rule's current values.
6. WHEN the "New Rule" button is clicked, THE Platform SHALL open the rule editor sidebar form with empty fields.
7. THE rule editor form SHALL include fields for: Rule Name, Reward Type (POINTS / CASHBACK / VISIT), Ratio (with context-appropriate label), Minimum Purchase amount, and an Enable Policy toggle.
8. THE rule editor SHALL display a context-sensitive label for the Ratio field: "Points per ₹10 Spent" for POINTS, "Cashback Percentage (e.g. 0.05 = 5%)" for CASHBACK, "Bonus Points per Store Visit" for VISIT.
9. IF the rule editor form is submitted with an empty Rule Name, a Ratio value that is not a number greater than 0, or a Minimum Purchase value that is not a number ≥ 0, THEN THE Loyalty_Page SHALL display an inline validation error and SHALL NOT submit the form.
10. WHEN a valid rule editor form is submitted, THE Platform SHALL upsert the RewardRule via dbService, display a success message, close the editor, and refresh the rules list.
11. IF the upsert operation fails, THEN THE Loyalty_Page SHALL display an inline error message and keep the editor open with the user's entered values preserved.
12. THE Loyalty_Page SHALL display an AI Loyalty Recommendations section with at least three recommendation cards, each showing: customer name, segment badge, trigger reason, suggested action, and an "Execute Campaign" button.
13. WHEN "Execute Campaign" is clicked on a recommendation card, THE Loyalty_Page SHALL replace the button label with "Campaign Sent", render a confirmation icon on the card, and disable the button for that recommendation.
14. WHILE no editor sidebar is open, THE Loyalty_Page SHALL display an empty-state prompt in the editor area encouraging the user to select a rule or create a new one.
15. IF no recommendation cards exist in the AI Loyalty Recommendations section, THEN THE Loyalty_Page SHALL display a non-empty empty-state message in that section.

---

### Requirement 8: Reports & Analytics

**User Story:** As a store owner, I want to view date-filtered business analytics charts and a tabular summary ledger, so that I can track revenue trends and generate exportable reports.

#### Acceptance Criteria

1. THE Reports_Page SHALL fetch DailySummary records for the currently active Store and display a date range filter with options: Last 7 Days, Last 15 Days, Last 30 Days.
2. WHEN the date range filter changes, THE Reports_Page SHALL re-fetch and re-render all charts and summary statistics for the selected range.
3. THE Reports_Page SHALL display four aggregate KPI cards for the selected range: Total Sales Revenue (sum of totalRevenue), Transactions Processed (sum of transactionCount), Average Basket Size (Total Sales Revenue ÷ Transactions Processed, displayed as ₹0 when Transactions Processed is 0), and Payment Mode Share (UPI % and Card % of total revenue, each displayed to one decimal place and shown as 0.0% when total revenue is 0).
4. THE Reports_Page SHALL display a Revenue Growth & Ticket Volume dual-axis line chart with one data point per calendar day, plotting `totalRevenue` on the left Y-axis (teal) and `transactionCount` on the right Y-axis (blue) over the selected date range.
5. THE Reports_Page SHALL display a Payment Flow Breakdown stacked bar chart with one bar per calendar day, plotting UPI, Card, and Cash revenue as stacked segments with teal, blue, and slate colors, with zero-height segments for days with no revenue for a given method.
6. THE Reports_Page SHALL display a Ledger Summaries table showing per-day rows with columns: Reporting Date, Total Sales, Transaction Count, Avg Order Value (Total Sales ÷ Transaction Count, "—" when count is 0), UPI Share (%), Card Share (%), Cash Share (%), and Loyalty Customers (count of distinct loyalty-enrolled customers with ≥ 1 transaction that day) — sorted by date descending.
7. WHEN the "CSV" export button is clicked, THE Platform SHALL generate and download a CSV file containing one row per filtered DailySummary record with the same columns as the Ledger Summaries table.
8. WHEN the "PDF Report" button is clicked, THE Platform SHALL display a browser confirmation dialog with the message "PDF report generation is not available in demo mode."
9. IF the selected date range contains no DailySummary data, THEN THE Reports_Page SHALL display a non-empty empty-state message within each chart panel and render an empty table with a non-empty descriptive message.

---

### Requirement 9: Settings

**User Story:** As a store owner, I want to configure store details, payment method preferences, staff access, and third-party integrations, so that I can customize the platform to match my business operations.

#### Acceptance Criteria

1. THE Settings_Page SHALL present four tabbed panels: Store Profile, Payments Setup, Staff Management, and App Integrations.
2. WHEN a tab is clicked, THE Settings_Page SHALL display that tab's panel without a page reload and apply a primary style bottom border to the active tab, removing it from all inactive tabs.
3. THE Store Profile tab SHALL contain editable fields for: Store Branch Name (required, max 100 characters), Store Phone, and Merchant Address, with a "Save Profile Changes" submit button.
4. WHEN the Store Profile form is submitted with a non-empty Store Branch Name of at most 100 characters, THE Platform SHALL persist the store update via dbService and display a success toast notification.
5. THE Payments Setup tab SHALL contain toggle switches for: Accept UPI Payments (with a UPI VPA ID input revealed when enabled), Accept Card Terminal (with a Terminal ID input revealed when enabled), and Record Cash Transactions.
6. WHEN the Payments Setup form is submitted, THE Settings_Page SHALL display a success toast notification confirming the preferences were saved.
7. THE Staff Management tab SHALL display the current staff list in a table with columns: Name, Email, Access Role (color-coded badge), and a Delete action.
8. THE Staff Management tab SHALL contain an Add Staff form with a required Name field (max 100 characters), a required Email field (valid email format), a Role dropdown (CASHIER, MANAGER, OWNER), and an Add Member button.
9. WHEN the Add Staff form is submitted with a non-empty Name, a valid email address, and a selected Role, THE Platform SHALL persist the new User via dbService and refresh the staff table.
10. IF the Add Staff form is submitted with an empty Name, an empty Email, an invalid email format, or an email already assigned to an existing staff member, THEN THE Settings_Page SHALL display a toast notification describing the specific validation error and SHALL NOT persist the record.
11. WHEN the Delete button for a staff member is clicked AND the staff list contains more than one member, THE Platform SHALL remove that User via dbService and refresh the staff table.
12. IF the Delete button is clicked AND the staff list contains exactly one member, THEN THE Settings_Page SHALL display an error toast notification indicating the last staff member cannot be removed and SHALL NOT delete the record.
13. THE App Integrations tab SHALL display exactly four integration cards (WhatsApp, QuickBooks, PineLabs, Razorpay), each showing: a logo emoji, name, description, and a connected/connect toggle button.
14. WHEN an integration toggle button is clicked, THE Settings_Page SHALL update the connected state for that integration and display a toast notification confirming the connection change.
15. IF persisting a Store Profile update or a staff operation via dbService fails, THEN THE Settings_Page SHALL display an error toast notification describing the failure and SHALL NOT modify the local form state.
16. ALL toast notifications SHALL appear in the bottom-right corner of the screen, auto-dismiss after 3 seconds, use green styling for success confirmations, and use rose-red styling for error notifications.

---

### Requirement 10: Data Persistence & Database Layer

**User Story:** As a developer, I want the platform to work seamlessly with both a live PostgreSQL database and an in-memory mock database, so that the app is fully functional in demo mode without any database configuration.

#### Acceptance Criteria

1. THE Platform SHALL connect to PostgreSQL via Prisma ORM when the `DATABASE_URL` environment variable is set and the PrismaClient initializes without throwing an error.
2. WHEN `DATABASE_URL` is not set, THE dbService SHALL transparently fall back to MockDb for all data operations without throwing runtime errors.
3. IF `DATABASE_URL` is set but the PrismaClient throws an error during initialization, THEN THE dbService SHALL fall back to MockDb and log the initialization error to the server console.
4. THE MockDb SHALL be initialized once per server process using a `globalThis` singleton, preserving state across hot-reloads in development.
5. THE MockDb SHALL contain realistic seeded data: 1 Merchant, 2 Stores, 3 Users, 10 Customers (spanning all four segments), 3 RewardRules, 75 Transactions spread across 30 days, and pre-calculated DailySummary records.
6. THE Prisma schema SHALL define the following models: Merchant, Store, User, Customer, LoyaltyAccount, Transaction, PaymentMethod, RewardRule, Redemption, DailySummary — matching the types defined in `types/index.ts`.
7. WHEN a Transaction is recorded via dbService with status COMPLETED and a linked Customer, THE dbService SHALL update the Customer's LoyaltyAccount by: (a) adding `floor(transaction.amount / 10 × activePointsRule.ratio)` to pointsBalance, (b) incrementing visitsCount by 1, and (c) setting tier to BRONZE if pointsBalance < 300, SILVER if 300 ≤ pointsBalance < 1000, or GOLD if pointsBalance ≥ 1000. For Prisma, this update SHALL be performed within a single database transaction.
8. WHEN a Transaction is recorded via dbService with status COMPLETED, THE dbService SHALL upsert the DailySummary record for that Store and the calendar date of the transaction's `createdAt` field, incrementing totalRevenue, transactionCount, and the relevant method revenue field.
9. WHEN the Customer's segment is re-evaluated after a Transaction, THE dbService SHALL classify the Customer as: HIGH_SPENDER if visitsCount ≥ 10 AND pointsBalance ≥ 1000; REPEAT if visitsCount ≥ 3 (and not HIGH_SPENDER); AT_RISK if the customer's last transaction was more than 30 days ago (and not HIGH_SPENDER or REPEAT); NEW otherwise.

---

### Requirement 11: Responsive Design & Visual System

**User Story:** As a merchant using the platform on any device, I want all pages to render correctly at desktop, tablet, and mobile breakpoints, so that I can manage my store on the go.

#### Acceptance Criteria

1. THE Platform SHALL render all pages responsively at three breakpoints: desktop (≥ 1024px), tablet (768px–1023px), and mobile (< 768px).
2. WHILE the viewport is below 768px, THE Platform SHALL stack KPI card grids vertically (single column) and collapse the Sidebar into a mobile drawer opened by a menu button in the navigation bar.
3. THE Platform SHALL apply design system color tokens consistently across all UI elements such that no element uses a hardcoded color value that bypasses the token system defined in `globals.css`.
4. THE Platform SHALL use the Geist Sans typeface for headings, labels, and navigation items, and the Inter typeface for body text and data table content.
5. ALL currency values displayed in data tables and KPI cards SHALL use tabular-figures numeric rendering (via the `font-numeric` CSS class).
6. ALL KPI stat cards, report summary cards, and modal containers SHALL apply the soft ambient shadow (`shadow-soft`: 2px tight + 12px wide at 5% opacity) and a 1px border using the `border-light` token.
7. THE Platform SHALL use rounded corners consistently: 8px radius for buttons and inputs, 12px radius for card containers, and fully circular radius for status badges and tier chips.
8. ALL interactive buttons SHALL apply a scale-down transform (to approximately 98% of original size) on the active/pressed state.
9. ALL input focus states SHALL apply the primary brand border color and a 1px ring at 10% primary color opacity.

---

### Requirement 12: Application Performance & State Management

**User Story:** As a developer, I want the platform to use an appropriate mix of server-side rendering and client-side state, so that pages load fast and interactive widgets remain responsive.

#### Acceptance Criteria

1. IF a page or component requires React state, event handlers, `useEffect`, or Recharts rendering, THEN it SHALL be marked with the `'use client'` directive at the top of the file.
2. THE Platform SHALL use the Zustand `useAppStore` for in-memory global client state, maintaining: `currentStoreId`, `currentUserId`, and `isRecordPaymentOpen`.
3. WHEN `currentStoreId` changes in Zustand, ALL data-fetching components SHALL clear their stale data and re-load their data for the new Store via their `useEffect` dependency on `currentStoreId`.
4. WHILE an async data-fetch operation is in progress, THE Platform SHALL display a spinner and a non-empty loading message that is distinct per page (e.g., "Analyzing store performance…" for Dashboard, "Loading transactions…" for the Transactions Ledger).
5. THE Platform SHALL not expose `DATABASE_URL` or any other server-side environment variable to the client bundle.
6. IF a Server Action mutates data, THEN it SHALL call `revalidatePath` or invoke `router.refresh()` after the mutation completes, to ensure the Next.js router cache is cleared.

---

### Requirement 13: Create Store

**User Story:** As a merchant, I want to create new store branches directly from the Settings page, so that I can expand my business without requiring manual database edits or code changes.

#### Acceptance Criteria

1. THE Settings_Page SHALL present a "Stores" tab as a fifth tab panel, rendered alongside the existing Store Profile, Payments Setup, Staff Management, and App Integrations tabs.
2. THE Stores tab SHALL contain a Store_Creator form with the following fields: Store Branch Name (required, text, max 100 characters), Store Address (optional, text, max 255 characters), and Store Phone (optional, text, max 20 characters), plus a "Create Store" submit button.
3. WHEN the Store_Creator form is submitted AND the Store Branch Name is non-empty and at most 100 characters, THE Platform SHALL invoke `dbService.createStore()` with the provided name, address, and phone values.
4. THE `dbService.createStore()` method SHALL accept `{ name: string; address?: string | null; phone?: string | null; merchantId: string }` and return the persisted Store object. WHEN the Prisma path is active, it SHALL call `prisma.store.create()`. WHEN the MockDb path is active, it SHALL construct a new Store object with a UUID-like generated `id`, the provided `merchantId`, the provided field values, and `new Date()` for both `createdAt` and `updatedAt`, push it to `getMockDb().stores`, and return the constructed object.
5. WHEN `dbService.createStore()` resolves successfully, THE Platform SHALL display a success toast notification with the text "New store branch created successfully.", then invoke `window.location.reload()` so that the Navbar Store Switcher re-reads the updated store list on the subsequent page load.
6. WHEN the page reloads after a successful store creation, THE Navbar Store Switcher SHALL include the newly created Store in its dropdown list alongside all pre-existing Stores, making it selectable as the active Store.
7. IF the Store_Creator form is submitted with an empty Store Branch Name, a Store Branch Name exceeding 100 characters, or a Store Phone exceeding 20 characters, THEN THE Settings_Page SHALL display an inline validation error message directly beneath the offending field and SHALL NOT invoke `dbService.createStore()`.
8. IF `dbService.createStore()` rejects (throws an error), THEN THE Settings_Page SHALL display an error toast notification containing the error message and SHALL NOT invoke `window.location.reload()`.
9. WHILE the Store_Creator form submission is awaiting `dbService.createStore()`, THE Store_Creator SHALL disable the "Create Store" button and display a visible loading indicator (e.g., spinner icon or "Creating…" label) within the Store_Creator form area, preventing duplicate submissions.
10. ALL toast notifications emitted by the Store_Creator SHALL comply with the toast styling rules defined in Requirement 9, Acceptance Criterion 16: bottom-right placement, auto-dismiss after 3 seconds, green styling for success, rose-red styling for errors.
11. THE `dbService.createStore()` method SHALL be callable independently of any UI component — given a valid `name` (non-empty string, ≤ 100 chars) and a valid `merchantId`, it SHALL always return a Store object whose `id` is a non-empty string, `name` matches the input, `merchantId` matches the input, `createdAt` is a valid Date, and `updatedAt` is a valid Date.
