# Design Document: StitchPay — Small Business Finance & Loyalty Platform

## Overview

StitchPay is a Next.js 15 (App Router) web application targeting Indian small business owners. It unifies multi-mode payment recording (UPI, Card, Cash, Split), customer loyalty management (points, cashback, visit-based rewards), business analytics, and operational settings into a single merchant console.

The application operates in two modes:

- **Production mode**: When `DATABASE_URL` is set, `dbService` routes all data operations through Prisma ORM to a PostgreSQL backend.
- **Demo/fallback mode**: When `DATABASE_URL` is absent or PrismaClient fails to initialize, `dbService` transparently falls back to `MockDb` — a `globalThis` singleton seeded with realistic fixture data (1 merchant, 2 stores, 3 users, 10 customers, 75 transactions, pre-computed DailySummary records).

The entire UI is built with `'use client'` React components using Tailwind CSS, Recharts for charts, Zustand for lightweight global state, and `lucide-react` for iconography.

### Key Design Decisions

| Decision | Rationale |
|---|---|
| `dbService` abstraction layer | Allows Prisma ↔ MockDb swap with zero UI code changes |
| `globalThis.mockDbStore` singleton | Preserves in-memory state across hot-reloads in Next.js dev server |
| Zustand store (not Context) | Minimal boilerplate; `currentStoreId` is the only cross-page dependency |
| `customerName` denormalized on `Transaction` (types only) | Avoids a JOIN on every transaction list render; MockDb populates it; Prisma omits it from schema — this is a **known gap** |
| `DailySummary` as pre-aggregated table | Avoids expensive full-table scans on `Transaction` for the Reports page |
| Split payment as `PaymentMethod[]` on `Transaction` | Allows arbitrary payment mode combinations without a nullable per-mode column |

---

## Architecture

### High-Level System Architecture

```mermaid
graph TB
    subgraph Browser["Browser (Client)"]
        LP[Landing Page /]
        AppShell["App Shell (app/(app)/layout.tsx)"]
        Dashboard["/dashboard"]
        Transactions["/transactions"]
        Customers["/customers"]
        Loyalty["/loyalty"]
        Reports["/reports"]
        Settings["/settings"]
        RPM["RecordPaymentModal (Global)"]
    end

    subgraph StateLayer["Client State"]
        ZS["Zustand Store\n(currentStoreId, currentUserId,\nisRecordPaymentOpen)"]
    end

    subgraph ServiceLayer["Service Layer (lib/)"]
        DBS["dbService (lib/db.ts)\nUnified data access"]
        MDB["MockDb (lib/mockDb.ts)\nglobalThis singleton"]
        UTILS["Utils (lib/utils.ts)\ncn(), formatCurrency(),\nformatDate(), formatDateTime()"]
    end

    subgraph DataLayer["Data Layer"]
        PRISMA["PrismaClient\n(PostgreSQL)"]
        INMEM["In-Memory MockDbStore\nglobalThis.mockDbStore"]
    end

    subgraph DB["Database"]
        PG[("PostgreSQL\n(Prisma schema)")]
    end

    AppShell --> Dashboard
    AppShell --> Transactions
    AppShell --> Customers
    AppShell --> Loyalty
    AppShell --> Reports
    AppShell --> Settings
    AppShell --> RPM

    Dashboard --> ZS
    Transactions --> ZS
    Customers --> ZS
    Loyalty --> ZS
    Reports --> ZS
    Settings --> ZS
    RPM --> ZS

    Dashboard --> DBS
    Transactions --> DBS
    Customers --> DBS
    Loyalty --> DBS
    Reports --> DBS
    Settings --> DBS
    RPM --> DBS

    DBS -->|"DATABASE_URL set\n& Prisma OK"| PRISMA
    DBS -->|"fallback"| MDB
    MDB --> INMEM
    PRISMA --> PG
```

### Component Hierarchy

```mermaid
graph TD
    RL["app/layout.tsx\n(Root: fonts, metadata)"]
    LP["app/page.tsx\n(Landing)"]
    AL["app/(app)/layout.tsx\n(App Shell)"]

    RL --> LP
    RL --> AL

    AL --> SB["components/layout/sidebar.tsx"]
    AL --> NB["components/layout/navbar.tsx"]
    AL --> RPM["components/modals/record-payment-modal.tsx"]
    AL --> PAGES["Page Slots (children)"]

    PAGES --> DB["app/(app)/dashboard/page.tsx"]
    PAGES --> TX["app/(app)/transactions/page.tsx"]
    PAGES --> CX["app/(app)/customers/page.tsx"]
    PAGES --> LY["app/(app)/loyalty/page.tsx"]
    PAGES --> RP["app/(app)/reports/page.tsx"]
    PAGES --> ST["app/(app)/settings/page.tsx"]

    DB --> SC["components/ui/stat-card.tsx"]
    DB --> RC["Recharts: AreaChart, PieChart"]
    TX --> RC2["Recharts: (table only)"]
    RP --> RC3["Recharts: LineChart, BarChart"]
```

### Data Flow: Record Payment → Loyalty Update → DailySummary Upsert

```mermaid
sequenceDiagram
    actor Cashier
    participant RPM as RecordPaymentModal
    participant ZS as Zustand Store
    participant DBS as dbService
    participant DB as Prisma / MockDb

    Cashier->>RPM: Fill amount, select customer & payment mode
    RPM->>RPM: Validate (amount > 0, split sum matches if SPLIT)
    Cashier->>RPM: Click "Submit Payment"
    RPM->>DBS: addTransaction({ storeId, customerId, amount, paymentMethods })
    DBS->>DB: INSERT Transaction + PaymentMethod rows

    alt COMPLETED + has customerId
        DBS->>DB: SELECT LoyaltyAccount WHERE customerId
        DB-->>DBS: loyaltyAccount
        DBS->>DBS: pointsEarned = floor(amount / 10 × rule.ratio)
        DBS->>DB: UPDATE LoyaltyAccount SET pointsBalance += pointsEarned,\nvisitsCount += 1, tier = recalculate(newPoints)
        DBS->>DBS: Classify segment(visitsCount, pointsBalance, lastTxDate)
        DBS->>DB: UPDATE Customer SET segment = newSegment
    end

    alt COMPLETED
        DBS->>DB: SELECT DailySummary WHERE storeId + date
        alt exists
            DBS->>DB: UPDATE DailySummary INCREMENT revenue + method fields
        else
            DBS->>DB: INSERT DailySummary
        end
    end

    DB-->>DBS: Transaction record
    DBS-->>RPM: Transaction
    RPM->>RPM: Show success state
    RPM->>ZS: setRecordPaymentOpen(false)
    RPM->>RPM: window.location.reload()
```

---

## Components and Interfaces

### App Shell — `app/(app)/layout.tsx`

Renders the full-bleed flex container: `Sidebar` + main column (`Navbar` + `<main>` slot + `RecordPaymentModal`).

```typescript
// Props (implicit — Next.js layout convention)
interface AppLayoutProps {
  children: React.ReactNode;
}
// Internal state
const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
```

### Sidebar — `components/layout/sidebar.tsx`

```typescript
interface SidebarProps {
  onMobileClose?: () => void;
  isMobileOpen?: boolean;   // default false
}
```

- Desktop: `sticky top-0 h-screen` panel, togglable between `w-64` (expanded) and `w-16` (collapsed).
- Mobile: fixed drawer at `z-50`, translates from `-translate-x-full` to `translate-x-0` when `isMobileOpen`.
- Active route highlighted via `usePathname()` matching.

### Navbar — `components/layout/navbar.tsx`

```typescript
interface NavbarProps {
  onMobileMenuOpen: () => void;
}
```

- Store Switcher: renders stores from `mockDb.getStores()` on mount; calls `useAppStore().setStoreId()` on selection.
- User Switcher: renders users from `mockDb.getUsers()` on mount; calls `useAppStore().setUserId()`.
- "Record Payment" CTA: calls `useAppStore().setRecordPaymentOpen(true)`.
- Notifications: hardcoded mock dropdown (two items).

> **Note:** The Navbar reads stores/users from `mockDb` directly (bypassing `dbService`). This means store name updates via Settings → Store Profile are not reflected in the Navbar dropdown until a full page reload.

### RecordPaymentModal — `components/modals/record-payment-modal.tsx`

```typescript
// Driven entirely by Zustand: isRecordPaymentOpen, currentStoreId
// Internal state
const [customers, setCustomers] = useState<Customer[]>([]);
const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
const [amount, setAmount] = useState<string>('');
const [paymentType, setPaymentType] = useState<'UPI' | 'CASH' | 'CARD' | 'SPLIT'>('UPI');
const [upiAmount, setUpiAmount] = useState<string>('');
const [cashAmount, setCashAmount] = useState<string>('');
const [cardAmount, setCardAmount] = useState<string>('');
const [isSubmitting, setIsSubmitting] = useState(false);
const [success, setSuccess] = useState(false);
const [error, setError] = useState<string | null>(null);
```

Split validation guard (inline, pre-submit):

```typescript
if (paymentType === 'SPLIT' && Math.abs(splitSum - totalAmt) > 0.01) {
  // disable submit button + show error
}
```

On success: waits 1200ms, then `window.location.reload()`.

### StatCard — `components/ui/stat-card.tsx`

```typescript
interface StatCardProps {
  title: string;
  value: string | number;
  description?: string;
  icon?: React.ReactNode;
  trend?: { value: number; isPositive: boolean };
  className?: string;
}
```

### Dashboard — `app/(app)/dashboard/page.tsx`

Fetches `dbService.getTransactions(storeId)` and `dbService.getDailySummaries(storeId)` on mount and on `currentStoreId` change. Derives all KPI values client-side from the raw arrays. No server-side data fetching.

| KPI | Derivation |
|---|---|
| Total Sales | `sum(completedTxs.amount)` |
| Transaction Count | `completedTxs.length` |
| Average Order Value | `totalSales / txCount` (0 if txCount = 0) |
| Repeat Customer Rate | `customersWithGt1Tx / totalDistinctCustomers × 100` |

Charts: last 15 `DailySummary` records for area chart; payment method totals aggregated from all completed `Transaction.paymentMethods` for the pie chart.

### Transactions Page — `app/(app)/transactions/page.tsx`

All filtering is client-side (no API calls for filter changes). Filters composed in a `useEffect` watching `[searchQuery, methodFilter, statusFilter, dateFilter, allTransactions]`.

CSV export uses `data:text/csv` URI + programmatic `<a>` click (no server round-trip).

### Customers Page — `app/(app)/customers/page.tsx`

Segment counts derived client-side from the loaded `customers[]` array. Add Customer modal calls `dbService.addCustomer()` and then re-fetches the list.

### Loyalty Page — `app/(app)/loyalty/page.tsx`

AI recommendations are hardcoded mock data (not fetched from any service). Rule toggling and saving use `dbService.saveRewardRule()` (upsert).

### Reports Page — `app/(app)/reports/page.tsx`

Fetches `dbService.getDailySummaries(storeId)` and slices to `[-count]` for the chosen range. All aggregations are computed client-side. CSV export follows the same `data:text/csv` URI pattern.

### Settings Page — `app/(app)/settings/page.tsx`

- **Store Profile tab**: reads from `dbService.getStores()`, persists via `dbService.updateStoreProfile()`.
- **Payments Setup tab**: local toggle state only — no persistence layer for UPI/Card/Cash preferences.
- **Staff Management tab**: reads from `dbService.getUsers()`, add/delete via `dbService.addUser()` / `dbService.deleteUser()`.
- **App Integrations tab**: local toggle state only — no persistence layer.

---

## API Routes

The current implementation performs **all data access directly from client components** via `dbService` (which calls Prisma or MockDb). There are **no `app/api/` route handlers** in the built codebase.

This is viable in demo/MockDb mode because all data lives in the same Node.js process. In a production PostgreSQL deployment, the Prisma client **must not** be imported from `'use client'` components — this is a known architectural gap that would require extracting data fetching into Server Components or Route Handlers.

### Recommended API Routes (for production hardening)

| Route | Method | Description |
|---|---|---|
| `app/api/transactions/route.ts` | `GET` | List transactions with optional `storeId`, `status`, `method`, `dateRange` query params |
| `app/api/transactions/route.ts` | `POST` | Create transaction, update loyalty, upsert DailySummary |
| `app/api/customers/route.ts` | `GET` | List customers with optional `storeId`, `segment` |
| `app/api/customers/route.ts` | `POST` | Create customer + LoyaltyAccount |
| `app/api/reward-rules/route.ts` | `GET` | List reward rules by `storeId` |
| `app/api/reward-rules/route.ts` | `PUT` | Upsert reward rule |
| `app/api/daily-summaries/route.ts` | `GET` | Fetch DailySummaries by `storeId` + optional date range |
| `app/api/stores/[storeId]/route.ts` | `PATCH` | Update store profile |
| `app/api/users/route.ts` | `GET, POST` | List / add staff users |
| `app/api/users/[userId]/route.ts` | `DELETE` | Remove staff user |

---

## Data Models

### Entity Relationship Diagram

```mermaid
erDiagram
    Merchant {
        String id PK
        String name
        String email
        DateTime createdAt
        DateTime updatedAt
    }
    Store {
        String id PK
        String name
        String address
        String phone
        String merchantId FK
        DateTime createdAt
        DateTime updatedAt
    }
    User {
        String id PK
        String email
        String name
        UserRole role
        String merchantId FK
        DateTime createdAt
        DateTime updatedAt
    }
    Customer {
        String id PK
        String name
        String email
        String phone
        String segment
        String storeId FK
        DateTime createdAt
        DateTime updatedAt
    }
    LoyaltyAccount {
        String id PK
        String customerId FK
        Int pointsBalance
        Float cashbackBalance
        Int visitsCount
        LoyaltyTier tier
        DateTime createdAt
        DateTime updatedAt
    }
    Transaction {
        String id PK
        String storeId FK
        String customerId FK
        Float amount
        TransactionStatus status
        Int loyaltyPointsEarned
        DateTime createdAt
        DateTime updatedAt
    }
    PaymentMethod {
        String id PK
        String transactionId FK
        PaymentType method
        Float amount
        DateTime createdAt
    }
    RewardRule {
        String id PK
        String storeId FK
        String name
        RewardRuleType type
        Float ratio
        Float minPurchase
        Boolean isActive
        DateTime createdAt
        DateTime updatedAt
    }
    Redemption {
        String id PK
        String loyaltyAccountId FK
        Int pointsRedeemed
        Float cashbackRedeemed
        Float value
        DateTime createdAt
    }
    DailySummary {
        String id PK
        String storeId FK
        DateTime date
        Float totalRevenue
        Int transactionCount
        Float upiRevenue
        Float cashRevenue
        Float cardRevenue
        Int repeatCustomerCount
        DateTime createdAt
        DateTime updatedAt
    }

    Merchant ||--o{ Store : "owns"
    Merchant ||--o{ User : "employs"
    Store ||--o{ Customer : "registers"
    Store ||--o{ Transaction : "records"
    Store ||--o{ RewardRule : "configures"
    Store ||--o{ DailySummary : "aggregates"
    Customer ||--|| LoyaltyAccount : "has"
    Customer ||--o{ Transaction : "participates"
    Transaction ||--o{ PaymentMethod : "paid via"
    LoyaltyAccount ||--o{ Redemption : "redeems"
```

### TypeScript Interfaces (types/index.ts)

```typescript
export type UserRole = 'OWNER' | 'MANAGER' | 'CASHIER';
export type LoyaltyTier = 'BRONZE' | 'SILVER' | 'GOLD';
export type TransactionStatus = 'COMPLETED' | 'PENDING' | 'FAILED';
export type PaymentType = 'UPI' | 'CASH' | 'CARD';
export type RewardRuleType = 'POINTS' | 'CASHBACK' | 'VISIT';

export interface Transaction {
  id: string;
  storeId: string;
  customerId: string | null;
  customerName?: string | null;  // ⚠ denormalized — present in MockDb & types, absent from Prisma schema
  amount: number;
  status: TransactionStatus;
  paymentMethods: PaymentMethod[];
  loyaltyPointsEarned: number;
  createdAt: Date;
  updatedAt: Date;
}
```

### Loyalty Points Formula

For a completed transaction with a linked customer, where the store has an active POINTS-type RewardRule:

```
pointsEarned = floor(transactionAmount / 10 × activePointsRule.ratio)
```

**Example**: amount = ₹250, ratio = 0.1 → `floor(250 / 10 × 0.1)` = `floor(2.5)` = **2 points**

> **Gap**: Both `lib/db.ts` (Prisma path) and `lib/mockDb.ts` (MockDb path) currently use `floor(amount / 10)` — i.e., `ratio` is hardcoded to `1.0`. The correct formula above (using the active rule's ratio) is not yet applied. The RewardRule `ratio` field is stored but not read during transaction recording.

### Tier Classification

| Tier | Condition |
|---|---|
| BRONZE | `pointsBalance < 300` |
| SILVER | `300 ≤ pointsBalance < 1000` |
| GOLD | `pointsBalance ≥ 1000` |

### Segment Classification

Applied after every completed transaction with a linked customer:

| Segment | Condition |
|---|---|
| HIGH_SPENDER | `visitsCount ≥ 10 AND pointsBalance ≥ 1000` |
| REPEAT | `visitsCount ≥ 3` (and not HIGH_SPENDER) |
| AT_RISK | last transaction > 30 days ago (and not HIGH_SPENDER or REPEAT) |
| NEW | otherwise |

> **Gap**: The AT_RISK classification based on `lastTransactionDate > 30 days ago` is defined in `requirements.md` (Req 10.9) and in the Prisma `addTransaction` path but **not implemented in MockDb**. The MockDb's `addTransaction` only checks `visitsCount` for segment classification, so seeded AT_RISK customers (e.g., Vihaan Gupta, Riya Sen) are set at seed time rather than computed dynamically.

### Split Payment Validation

The total amount of all `PaymentMethod` entries for a split transaction must equal the `Transaction.amount` within a ±0.01 INR tolerance:

```
|sum(paymentMethod.amount for all methods) − transaction.amount| ≤ 0.01
```

This invariant is enforced in `RecordPaymentModal` before submission and should be enforced again server-side (in `dbService.addTransaction`) as a defense-in-depth measure.

### DailySummary Aggregation Invariant

For a given `storeId` and calendar `date`, the `DailySummary.totalRevenue` must equal the sum of amounts of all COMPLETED transactions for that store on that date:

```
DailySummary.totalRevenue = sum(t.amount for t in Transactions
  where t.storeId = storeId
    AND t.status = 'COMPLETED'
    AND date(t.createdAt) = date)
```

Similarly:
- `upiRevenue = sum(pm.amount where pm.method = 'UPI')`
- `cashRevenue = sum(pm.amount where pm.method = 'CASH')`
- `cardRevenue = sum(pm.amount where pm.method = 'CARD')`
- `transactionCount = count(t) where t.status = 'COMPLETED'`

### Known Schema Gaps

| Gap | Description | Impact |
|---|---|---|
| `customerName` on Transaction | Present in `types/index.ts` and MockDb, absent from Prisma schema | Prisma transactions cannot be queried with customer name without a JOIN; UI falls back to "Anonymous Customer" for Prisma-backed rows |
| `seed.ts` unimplemented | `prisma/seed.ts` exists but has no seed logic | PostgreSQL deployments start with an empty database |
| AT_RISK segment in MockDb | Not computed from `lastTransactionDate` — set only at seed time | Segment accuracy degrades in long-running MockDb sessions |
| Payment preferences not persisted | Settings → Payments Setup and App Integrations use local React state only | UPI VPA, card TID, and integration connections reset on page reload |
| Navbar bypasses dbService | `navbar.tsx` calls `mockDb.getStores()` directly | Store name updates via Settings are not reflected in the store switcher without a reload |


---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

The properties below are derived from the acceptance criteria prework analysis. After reflection, six distinct universal properties were identified. Properties 1 and 2 (points formula and tier calculation) are closely related but test different things: the formula tests the arithmetic of points earning, while the tier test is a pure classification function. Both are kept because a bug in one does not imply a bug in the other.

---

### Property 1: Split payment amounts must sum to the transaction total

*For any* transaction total amount `T` and any combination of UPI, Cash, and Card split amounts `(u, ca, cd)` where each ≥ 0, the split payment is valid if and only if `|u + ca + cd − T| ≤ 0.01`. The Record Payment Modal MUST accept the split when this condition holds and MUST reject it (disabling the submit button and displaying an error) when the condition does not hold.

**Validates: Requirements 3.7, 3.5**

---

### Property 2: Loyalty points earned formula is deterministic

*For any* completed transaction with amount `A` (in INR, > 0) and an active POINTS-type RewardRule with ratio `r` (> 0), the loyalty points earned MUST equal `floor(A / 10 × r)`. This must hold for all valid positive amounts and all valid positive ratios, including non-integer values, large amounts, and fractional ratios.

**Validates: Requirements 3.10, 10.7**

---

### Property 3: Tier classification is a pure function of points balance

*For any* points balance value `p` (integer ≥ 0), the loyalty tier MUST be:
- `BRONZE` if `p < 300`
- `SILVER` if `300 ≤ p < 1000`
- `GOLD` if `p ≥ 1000`

This classification must be exhaustive (every non-negative integer maps to exactly one tier) and must hold consistently after every LoyaltyAccount update, with no overlap or gap between tier boundaries.

**Validates: Requirements 3.10, 10.7**

---

### Property 4: Segment classification is deterministic given (visitsCount, pointsBalance, daysSinceLastTransaction)

*For any* combination of `visitsCount` (integer ≥ 0), `pointsBalance` (integer ≥ 0), and `daysSinceLastTransaction` (integer ≥ 0), the customer segment MUST be assigned according to the following priority-ordered rules with no ambiguity:
1. `HIGH_SPENDER` if `visitsCount ≥ 10 AND pointsBalance ≥ 1000`
2. `REPEAT` if `visitsCount ≥ 3` (and rule 1 does not apply)
3. `AT_RISK` if `daysSinceLastTransaction > 30` (and rules 1 and 2 do not apply)
4. `NEW` otherwise

For every valid input triple, exactly one segment is returned, and re-evaluating with the same inputs always yields the same segment.

**Validates: Requirements 10.9**

---

### Property 5: DailySummary revenue aggregation is consistent with its source transactions

*For any* store and any calendar date, the `DailySummary.totalRevenue` MUST equal the sum of `amount` values of all `COMPLETED` transactions for that store on that date. Additionally: `upiRevenue = sum(pm.amount where pm.method = 'UPI')`, `cashRevenue = sum(pm.amount where pm.method = 'CASH')`, `cardRevenue = sum(pm.amount where pm.method = 'CARD')`, and `transactionCount = count(COMPLETED transactions)`. These invariants must hold after any number of transaction insertions.

**Validates: Requirements 10.8**

---

### Property 6: CSV export rows correspond exactly to the filtered transaction set

*For any* set of filtered transactions visible in the Transactions Ledger at the time the Export CSV button is clicked, the generated CSV file MUST contain exactly one data row per filtered transaction (plus one header row), in the same order, with each row correctly encoding: Transaction ID, ISO date string, customer name (or "Anonymous"), amount, payment methods joined by ";", status, and loyalty points earned. No rows from outside the filtered set may appear, and no visible row may be omitted.

**Validates: Requirements 5.9**

---

## Error Handling

### Client-Side Validation Errors

| Location | Error Condition | Behavior |
|---|---|---|
| RecordPaymentModal | Amount ≤ 0 or non-numeric | Inline error message, form not submitted |
| RecordPaymentModal | Split sum mismatch > ₹0.01 | Submit button disabled, error shows exact discrepancy |
| RecordPaymentModal | No split amount > 0 in SPLIT mode | Inline error, form not submitted |
| Add Customer modal | Empty name or phone field | Inline validation error, `dbService.addCustomer` not called |
| Loyalty rule editor | Empty name, ratio ≤ 0, or non-numeric min purchase | Inline error, `dbService.saveRewardRule` not called |
| Settings → Add Staff | Empty name, empty/invalid email | Toast error notification |
| Settings → Delete last staff | Attempt to delete sole member | Toast error, `dbService.deleteUser` not called |

### Service Layer Errors (dbService)

All `dbService` methods wrap Prisma operations in `try/catch`. On failure:
1. A `console.error` is emitted with the operation name and the error.
2. The method falls back to the equivalent `mockDb` operation.

This fallback pattern means a transient Prisma error silently degrades to MockDb state for that request. In production, this could cause data inconsistency. The current design prioritises demo-mode resilience over strict error propagation.

### Page-Level Loading and Error States

All data-fetching pages (`dashboard`, `transactions`, `customers`, `loyalty`, `reports`, `settings`) follow the same pattern:

```typescript
const [loading, setLoading] = useState(true);
useEffect(() => {
  async function load() {
    setLoading(true);
    try { /* fetch + setData */ }
    catch (e) { console.error(e); /* show error state */ }
    finally { setLoading(false); }
  }
  load();
}, [currentStoreId]);
```

Loading state: centered spinner + descriptive label (e.g., "Analyzing store performance…").  
Error state: inline error message within the affected panel; table/chart is not rendered.  
Empty state: descriptive empty-state panel with a suggested next action.

### Modal Error States

- `RecordPaymentModal`: red alert box inside modal; modal stays open.
- Audit detail modal (Transactions): read-only; no error state needed.
- Add Customer modal: red inline error above form fields.
- Loyalty rule editor: red inline error box within the sidebar form.
- Settings toast: bottom-right corner, auto-dismisses after 3000ms; red for errors, green for success.

---

## Testing Strategy

### Approach

The application's logic is amenable to property-based testing (PBT) in two key areas: pure computational functions (points formula, tier classification, segment classification) and validation invariants (split sum, CSV export consistency, filter correctness). PBT is not appropriate for the UI rendering layer (Recharts components, Tailwind styling) or the Prisma/MockDb infrastructure wiring.

The recommended testing library is **fast-check** (TypeScript-native, works with Jest and Vitest).

### Unit Tests

Unit tests cover specific examples, edge cases, and integration points that are not suited to property generation:

- `formatCurrency(0)` → `"₹0"`
- `formatCurrency(1234567.89)` → correct INR format
- `dbService.addCustomer` creates LoyaltyAccount with `pointsBalance=0, visitsCount=1, tier=BRONZE`
- `dbService.addTransaction` with `status='FAILED'` does NOT update LoyaltyAccount
- `dbService.addTransaction` with `customerId=null` does NOT update any LoyaltyAccount
- `handleExportCSV` with `filteredTransactions=[]` does not trigger download
- AT_RISK segment: customer with `visitsCount=2` and last transaction 31 days ago → `AT_RISK`
- Settings: attempting to delete the last staff member shows error toast

### Property-Based Tests

Each test must run a minimum of **100 iterations** per property. Tag format: `Feature: small-business-finance-loyalty, Property {N}: {short description}`.

```typescript
// Example structure using fast-check + Vitest

import fc from 'fast-check';
import { describe, it, expect } from 'vitest';

// Feature: small-business-finance-loyalty, Property 1: split payment sum validation
describe('Property 1: Split payment sum validation', () => {
  it('accepts split when |sum - total| <= 0.01', () => {
    fc.assert(fc.property(
      fc.float({ min: 0.01, max: 999999.99 }),
      fc.float({ min: 0, noNaN: true }),
      fc.float({ min: 0, noNaN: true }),
      fc.float({ min: 0, noNaN: true }),
      (total, upi, cash, card) => {
        const sum = upi + cash + card;
        const diff = Math.abs(sum - total);
        const isValid = diff <= 0.01;
        // validateSplit returns true if valid, false if not
        expect(validateSplit(total, upi, cash, card)).toBe(isValid);
      }
    ), { numRuns: 100 });
  });
});

// Feature: small-business-finance-loyalty, Property 2: loyalty points formula
describe('Property 2: Loyalty points formula', () => {
  it('computes floor(amount / 10 * ratio) for any valid inputs', () => {
    fc.assert(fc.property(
      fc.float({ min: 0.01, max: 999999.99 }),
      fc.float({ min: 0.001, max: 100 }),
      (amount, ratio) => {
        const expected = Math.floor(amount / 10 * ratio);
        expect(computeLoyaltyPoints(amount, ratio)).toBe(expected);
      }
    ), { numRuns: 100 });
  });
});

// Feature: small-business-finance-loyalty, Property 3: tier classification
describe('Property 3: Tier classification', () => {
  it('maps every non-negative integer to exactly one tier', () => {
    fc.assert(fc.property(
      fc.integer({ min: 0, max: 100000 }),
      (points) => {
        const tier = classifyTier(points);
        if (points < 300) expect(tier).toBe('BRONZE');
        else if (points < 1000) expect(tier).toBe('SILVER');
        else expect(tier).toBe('GOLD');
      }
    ), { numRuns: 100 });
  });
});

// Feature: small-business-finance-loyalty, Property 4: segment classification
describe('Property 4: Segment classification', () => {
  it('assigns exactly one segment for any (visits, points, daysSinceLast) triple', () => {
    fc.assert(fc.property(
      fc.integer({ min: 0, max: 1000 }),
      fc.integer({ min: 0, max: 10000 }),
      fc.integer({ min: 0, max: 365 }),
      (visits, points, daysSince) => {
        const segment = classifySegment(visits, points, daysSince);
        const validSegments = ['HIGH_SPENDER', 'REPEAT', 'AT_RISK', 'NEW'];
        expect(validSegments).toContain(segment);
        // Priority ordering: HIGH_SPENDER takes precedence
        if (visits >= 10 && points >= 1000) expect(segment).toBe('HIGH_SPENDER');
        else if (visits >= 3) expect(segment).toBe('REPEAT');
        else if (daysSince > 30) expect(segment).toBe('AT_RISK');
        else expect(segment).toBe('NEW');
      }
    ), { numRuns: 100 });
  });
});

// Feature: small-business-finance-loyalty, Property 5: DailySummary aggregation
describe('Property 5: DailySummary aggregation', () => {
  it('totalRevenue equals sum of completed transaction amounts', () => {
    fc.assert(fc.property(
      fc.array(fc.record({
        amount: fc.float({ min: 0.01, max: 50000 }),
        status: fc.constantFrom('COMPLETED', 'FAILED', 'PENDING'),
        upi: fc.float({ min: 0, noNaN: true }),
        cash: fc.float({ min: 0, noNaN: true }),
        card: fc.float({ min: 0, noNaN: true }),
      }), { minLength: 0, maxLength: 50 }),
      (transactions) => {
        const completed = transactions.filter(t => t.status === 'COMPLETED');
        const summary = buildDailySummary(transactions);
        const expectedRevenue = completed.reduce((s, t) => s + t.amount, 0);
        expect(Math.abs(summary.totalRevenue - expectedRevenue)).toBeLessThanOrEqual(0.001);
        expect(summary.transactionCount).toBe(completed.length);
      }
    ), { numRuns: 100 });
  });
});

// Feature: small-business-finance-loyalty, Property 6: CSV export row correspondence
describe('Property 6: CSV export row correspondence', () => {
  it('exported CSV has exactly one row per filtered transaction', () => {
    fc.assert(fc.property(
      fc.array(fc.record({
        id: fc.string({ minLength: 1 }),
        customerName: fc.option(fc.string(), { nil: null }),
        amount: fc.float({ min: 0.01, max: 999999 }),
        status: fc.constantFrom('COMPLETED', 'FAILED', 'PENDING'),
        createdAt: fc.date(),
        loyaltyPointsEarned: fc.integer({ min: 0 }),
        paymentMethods: fc.array(
          fc.record({ method: fc.constantFrom('UPI', 'CASH', 'CARD'), amount: fc.float({ min: 0.01 }) }),
          { minLength: 1, maxLength: 3 }
        ),
      }), { minLength: 0, maxLength: 30 }),
      (filteredTransactions) => {
        const csv = buildCsvContent(filteredTransactions);
        const lines = csv.trim().split('\n').filter(Boolean);
        // 1 header row + N data rows
        expect(lines.length).toBe(filteredTransactions.length + 1);
      }
    ), { numRuns: 100 });
  });
});
```

### Integration Tests

Integration tests verify infrastructure wiring. These run with 1–3 representative examples, not randomized inputs:

| Test | Type | Description |
|---|---|---|
| `dbService` falls back to MockDb when no `DATABASE_URL` | SMOKE | Single check that `useDb()` returns false in test environment |
| `mockDb` singleton preserves state across calls | SMOKE | Call `getMockDb()` twice; verify same object reference |
| `dbService.addTransaction` updates `DailySummary` | INTEGRATION | Record 3 transactions; verify `getDailySummaries` reflects them |
| `dbService.addCustomer` creates linked `LoyaltyAccount` | INTEGRATION | Add customer; fetch with `getCustomers`; verify `loyaltyAccount` present |
| `dbService.getTransactions` returns descending order | INTEGRATION | Fetch; verify `createdAt[0] >= createdAt[1]` for any two adjacent records |

### Snapshot / Visual Tests

The Recharts chart components and Tailwind-styled cards do not benefit from PBT. The recommended approach is:

- Vitest component snapshot tests for `StatCard` with representative prop combinations.
- Visual regression tests (e.g., Storybook + Chromatic) for chart rendering at all three breakpoints.

### Test File Locations

```
__tests__/
  unit/
    utils.test.ts               — formatCurrency, formatDate, cn()
    loyaltyPoints.test.ts       — computeLoyaltyPoints, classifyTier
    segmentClassify.test.ts     — classifySegment
    splitValidation.test.ts     — validateSplit
    csvExport.test.ts           — buildCsvContent
    dailySummary.test.ts        — buildDailySummary aggregation
  pbt/
    splitPayment.pbt.test.ts    — Property 1
    loyaltyFormula.pbt.test.ts  — Property 2
    tierClassify.pbt.test.ts    — Property 3
    segmentClassify.pbt.test.ts — Property 4
    dailySummary.pbt.test.ts    — Property 5
    csvExport.pbt.test.ts       — Property 6
  integration/
    dbService.test.ts           — Integration smoke/integration tests
```

> **Implementation note**: The PBT tests require the pure functions (`computeLoyaltyPoints`, `classifyTier`, `classifySegment`, `validateSplit`, `buildCsvContent`, `buildDailySummary`) to be extracted from the page components and `dbService` into dedicated utility modules. This is the primary refactoring prerequisite before the test suite can be written.
