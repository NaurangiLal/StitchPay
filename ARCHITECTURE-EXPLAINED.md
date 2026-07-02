# StitchPay, Explained From Scratch

A complete, novice-friendly walkthrough of how this application is built — the frameworks, libraries, database schema, and (in the most detail) the authentication and authorization system. Every technical term is defined the first time it appears. There are no analogies; everything is explained in terms of what the code actually does.

---

## 1. What StitchPay is

StitchPay is a **web application** — a program that runs on a server and that users reach through a web browser — for small Indian businesses (retailers, cafés, kiosks). It does five things:

1. Records payments taken in multiple modes (UPI, card, cash, or a split across several modes).
2. Shows business performance on a dashboard using **KPI** ("Key Performance Indicator") cards and charts.
3. Keeps a customer registry, grouping customers into segments (new, repeat, high spender, at risk).
4. Runs a configurable loyalty program (points / cashback / visit-based rewards).
5. Exports business reports.

**JTBD (Job To Be Done):** *"When I run a small shop and take payments across UPI, card and cash, I want one screen that records every sale, tracks who my customers are, and rewards them automatically — so I can grow repeat business without spreadsheets or guesswork."* Everything in the codebase exists to serve that job.

A key design decision: the app runs in two modes. If a real database is configured it uses it; if not, it falls back to an in-memory demo dataset so it can run with zero setup. This is explained in detail in section 6.

---

## 2. The technology stack, layer by layer

Each layer below lists **what** it is, **why** it was chosen, and **how** it is used in the code.

### 2.1 Next.js 16 (App Router) — the framework

**What:** A **framework** is a pre-built skeleton of an application that gives you structure and common features so you do not write everything from scratch. Next.js is a framework built on top of **React** (see below). Next.js handles **routing** (deciding which page to show for a given URL), **rendering** (turning your code into HTML the browser can display), and running code on the **server** (the machine that hosts the app) as well as in the browser.

**Why:** Next.js lets the same project contain both the user interface *and* secure server-side logic (like database access and login checks) without a separate backend project. For a finance app this matters: sensitive operations must run on the server where users cannot tamper with them.

**How — the App Router:** In modern Next.js, the folder structure *is* the routing. Files live under the `app/` directory, and each folder becomes a URL path. A file named `page.tsx` inside a folder is the page shown at that URL:

- `app/page.tsx` → the landing page at `/`
- `app/login/page.tsx` → the login page at `/login`
- `app/(app)/dashboard/page.tsx` → the dashboard at `/dashboard`

The folder name in parentheses, `(app)`, is a **route group**. Parentheses tell Next.js: "use this folder only to group files and share a layout — do **not** add its name to the URL." So `(app)/dashboard/page.tsx` is served at `/dashboard`, not `/app/dashboard`. All the logged-in "console" pages (dashboard, transactions, customers, loyalty, reports, settings) live in this group so they can share one layout and one login guard.

**`layout.tsx`:** A layout is a component that wraps every page inside its folder. `app/layout.tsx` is the **root layout** (wraps the entire app — sets fonts, global CSS). `app/(app)/layout.tsx` wraps only the console pages and is where the login check runs (section 6.5).

### 2.2 React 19 — the UI library

**What:** **React** is a **library** (a collection of reusable code you call into, as opposed to a framework that calls into you) for building user interfaces out of **components**. A component is a reusable piece of UI written as a JavaScript/TypeScript function that returns markup describing what to show.

**Why:** React lets the interface be broken into small, testable pieces (a navbar, a sidebar, a stat card) and automatically re-draws the screen when data changes.

**How — JSX:** Components return **JSX**, which is HTML-like syntax written directly inside code. For example, from the login page:

```tsx
<button type="submit" disabled={isLoading}>
  {isLoading ? <Spinner /> : 'Sign In'}
</button>
```

`{ ... }` embeds live JavaScript inside the markup. Here it shows a spinner while `isLoading` is true and the text "Sign In" otherwise.

**Server Components vs Client Components** — this distinction is central to how the app stays secure:

- By default, components in the App Router are **Server Components**: they run only on the server, never in the browser. They can safely read the database and secrets.
- A file that begins with the line `'use client';` is a **Client Component**: it runs in the browser. It can use interactivity like button clicks, form typing, and React "hooks."
- You can see `'use client';` at the top of `app/login/page.tsx` and `app/(app)/layout.tsx` because those need browser interactivity.

**Hooks:** Hooks are special React functions whose names start with `use`. They let a component "remember" things and react to events:

- `useState` stores a value that, when changed, re-draws the component. In the login page, `const [email, setEmail] = useState('')` creates a variable `email` and a function `setEmail` to change it. This is **array destructuring** — `useState` returns a two-element array and this syntax names both elements in one line.
- `useEffect` runs code *after* the component appears on screen (for example, to check the URL for an error message).
- `useRouter` (from Next.js) gives programmatic navigation, e.g. `router.replace('/dashboard')`.

### 2.3 TypeScript — the language

**What:** **TypeScript** is JavaScript with **static types** added. A "type" is a declared shape for data — e.g. a value is a `string`, a `number`, or an object with specific fields. "Static" means these are checked *before* the program runs, at compile time.

**Why:** In a finance app, catching "you passed a string where a number was expected" before the code ships prevents whole classes of bugs. Types also document the code.

**How — syntax:** A type after a colon declares what something must be:

```ts
export type UserRole = 'OWNER' | 'MANAGER' | 'CASHIER';
```

This is a **union type**: `UserRole` must be exactly one of those three text values — nothing else compiles. The project defines the shape of every core object in `types/index.ts` using **interfaces**:

```ts
export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  merchantId: string;
  assignedStoreIds?: string[];   // the ? means this field is optional
  createdAt: Date;
  updatedAt: Date;
}
```

An **interface** describes the fields an object must have and their types. The `?` after `assignedStoreIds` marks it **optional** (may be absent). `string[]` means "an array of strings."

The `tsconfig.json` file configures TypeScript. Two settings worth knowing: `"strict": true` turns on the strictest checking (e.g. you must handle values that might be null), and the `paths` setting maps `@/*` to the project root — that is why imports read `@/lib/db` instead of long relative paths like `../../lib/db`.

### 2.4 PostgreSQL + Supabase + Prisma — the data layer

**What each is:**

- **PostgreSQL** ("Postgres") is a **relational database**: it stores data in tables of rows and columns, and enforces relationships between tables.
- **Supabase** is a hosting service that provides a managed PostgreSQL database *and* an authentication service (used in section 6). The app connects to Supabase's database over the internet.
- **Prisma** is an **ORM** ("Object-Relational Mapper"). An ORM is a library that lets you read and write database rows using normal code objects and method calls instead of writing raw **SQL** ("Structured Query Language," the text language databases understand). You describe your tables once in a schema file, and Prisma generates a type-safe **client** (a set of functions) to query them.

**Why:** Postgres is reliable and standard for financial data. Prisma gives type safety end-to-end — the same TypeScript types flow from the database into the UI — and generates the SQL for you, which reduces mistakes. Supabase bundles the database and login system so both come from one provider.

**How — two connection strings:** A **connection string** is a URL containing the address, username, and password for the database. The schema declares two:

```prisma
datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")   // pooled connection, used by the running app
  directUrl = env("DIRECT_URL")     // direct connection, used only for migrations
}
```

`env("DATABASE_URL")` reads a value from the **environment** — configuration stored outside the code, in the `.env` file, so secrets never get committed to source control. The app uses a **pooled** connection (port 6543, through a "connection pooler" that reuses a limited set of database connections efficiently) for normal traffic, and a **direct** connection (port 5432) only when changing the database structure. Details are in `SUPABASE_SETUP.md`.

### 2.5 The remaining libraries

- **Tailwind CSS v4** — a **utility-first CSS framework**. CSS is the language that styles web pages. "Utility-first" means you style elements by adding many small single-purpose classes directly in the markup rather than writing separate style files. Example: `className="w-full h-10 px-3 rounded-md"` means full width, height 10 units, horizontal padding 3, medium rounded corners. **Why:** fast, consistent styling with no separate stylesheet to keep in sync.
- **Radix UI** — a library of **unstyled, accessible UI primitives** (dialogs, dropdowns, tabs, selects). "Accessible" means they work correctly with keyboards and screen readers out of the box. **Why:** getting accessibility and keyboard behavior right by hand is hard; Radix provides the behavior and Tailwind provides the looks. Seen in `package.json` as the `@radix-ui/*` packages.
- **lucide-react** — an **icon library**; each icon (`CreditCard`, `Eye`, `ShieldCheck`) is imported as a React component.
- **Recharts** — a **charting library** for React; it turns arrays of numbers into line, bar, and pie charts on the dashboard and reports pages.
- **Zustand** — a lightweight **state-management library** (explained in section 5).
- **clsx / tailwind-merge / class-variance-authority** — small helpers for assembling CSS class strings conditionally (e.g. show a red border only on error) without conflicts.

---

## 3. Project structure

```
app/                  Routes (each folder = a URL); the (app) group holds the logged-in console
  (app)/dashboard     KPI cards, revenue trend, payment-split chart, recent activity
  (app)/transactions  Filterable ledger + CSV export
  (app)/customers     Customer registry (segmented) + add customer
  (app)/loyalty       Reward-rule editor
  (app)/reports       Date-filtered analytics
  (app)/settings      Store profile, staff, payments, integrations
  login/              The sign-in page
  layout.tsx          Root layout
components/           Reusable UI: layout (navbar, sidebar), modals, ui primitives
lib/                  The "brain": data access, auth, state, utilities
  db.ts               dbService — the unified data layer (Prisma or mock)
  mockDb.ts           In-memory demo database
  actions.ts          Server Actions — the single secured entry point for all data
  store.ts            Zustand store — client-side app state
  auth/               session.ts, actions.ts, authz.ts (the auth logic)
  supabase/           server.ts, client.ts, proxy-session.ts (Supabase wiring)
prisma/               schema.prisma (the data model) + seed.ts (demo data)
proxy.ts              Runs on every request; refreshes session & guards routes
types/                Shared TypeScript type definitions
scripts/              provision-auth.mjs (creates/links demo login accounts)
```

---

## 4. The database schema (`prisma/schema.prisma`)

The schema file is the **single source of truth** for the data model. Prisma reads it to (a) create the actual database tables and (b) generate a typed client. Each `model` block becomes a table; each field becomes a column.

### 4.1 Reading a model

```prisma
model Merchant {
  id        String   @id @default(uuid())
  name      String
  email     String   @unique
  stores    Store[]
  users     User[]
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}
```

Line by line:

- `id String @id @default(uuid())` — a text field that is the **primary key** (`@id`, the unique identifier of each row). `@default(uuid())` means if you do not supply one, the database generates a random **UUID** (a long unique string like `9f1c...`). Random IDs are safer than sequential numbers 1, 2, 3 because an attacker cannot guess the "next" record.
- `email String @unique` — a text column with a **uniqueness constraint**: the database refuses two merchants with the same email.
- `stores Store[]` and `users User[]` — these are **relation fields**, not real columns. `Store[]` means "many Stores belong to this Merchant." This is a **one-to-many relationship**.
- `createdAt DateTime @default(now())` — timestamp set automatically when the row is created.
- `updatedAt DateTime @updatedAt` — timestamp Prisma updates automatically on every change.

### 4.2 How relationships are wired

On the "many" side, the relationship names the linking column explicitly:

```prisma
model Store {
  id         String   @id @default(uuid())
  merchantId String
  merchant   Merchant @relation(fields: [merchantId], references: [id], onDelete: Cascade)
  ...
}
```

- `merchantId String` — a **foreign key**: a column holding the `id` of the Merchant this Store belongs to.
- `@relation(fields: [merchantId], references: [id], ...)` — tells Prisma the `merchantId` column points at the Merchant table's `id`.
- `onDelete: Cascade` — a rule: if a Merchant is deleted, automatically delete all its Stores too (the delete "cascades" down). Elsewhere the schema uses `onDelete: SetNull`, which instead blanks the link — e.g. deleting a Customer sets `customerId` to null on their transactions, preserving the financial record while removing the personal link.

### 4.3 Enums

An **enum** ("enumeration") is a type restricted to a fixed set of named values:

```prisma
enum UserRole { OWNER  MANAGER  CASHIER }
```

A `role UserRole @default(OWNER)` column can only ever hold one of these three, enforced by the database. The schema uses enums for `UserRole`, `LoyaltyTier`, `TransactionStatus`, `PaymentType`, and `RewardRuleType`.

### 4.4 The full model map

- **Merchant** — a business account. Owns many Stores and Users.
- **Store** — one physical location. Owns transactions, customers, reward rules, daily summaries. Has staff (a many-to-many link to User via the named relation `"StoreStaff"`).
- **User** — a person who logs in (owner, manager, or cashier). Carries the crucial `supabaseUserId` link (section 6) and `assignedStores` (which stores a staff member may access).
- **Customer** — a shopper at a store; has one optional **LoyaltyAccount**.
- **LoyaltyAccount** — points balance, cashback balance, visit count, and tier (bronze/silver/gold) for a customer. The `@unique` on `customerId` makes this a **one-to-one relationship** (each customer has at most one account).
- **Transaction** — a single sale: amount, status, and one or more **PaymentMethod** rows (so a ₹500 sale can be ₹300 UPI + ₹200 cash — a "split" payment).
- **PaymentMethod** — one portion of a transaction paid via one method.
- **RewardRule** — a store's configurable earning rule (e.g. "1 point per rupee" or "5% cashback above ₹200").
- **Redemption** — a record of points/cashback spent.
- **DailySummary** — a per-store, per-day rollup (total revenue, transaction count, revenue split by method, repeat-customer count) so dashboards load fast without recomputing from every transaction.

### 4.5 Migrations

A **migration** is a recorded, versioned change to the database structure. When the schema changes, Prisma generates a SQL file under `prisma/migrations/` describing exactly how to transform the database (create tables, add columns). This project has two: the initial `..._init` migration and `..._add_supabase_user_id`, which added the auth link column. Migrations let the database be rebuilt identically anywhere.

---

## 5. Client-side state — Zustand (`lib/store.ts`)

**What:** **State** is data the interface remembers while you use it (who is logged in, which store is selected, whether a modal is open). **Zustand** is a small library for holding this shared state in one place ("a store") that any component can read.

**Why:** Without a shared store, passing "who is logged in" down through every component by hand ("prop drilling") becomes unmanageable. Zustand keeps it in one object.

**How — syntax:**

```ts
export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      isLoggedIn: false,
      currentStoreId: '',
      login: (userId, role, name) => set({ isLoggedIn: true, currentUserId: userId, ... }),
      logout: () => set({ isLoggedIn: false, ... }),
    }),
    { name: 'stitchpay-store', storage: createJSONStorage(() => localStorage) }
  )
);
```

`create<AppState>()` builds the store; `AppState` is the TypeScript interface describing every field and function it holds. `set({...})` updates state and re-renders components that read the changed values. The `persist` **middleware** (code that wraps the store to add behavior) saves state so it survives page reloads.

**Important security note:** the store is persisted to **localStorage** — a browser storage area the user can edit. Because a user could tamper with it, localStorage is **not trusted for authentication**. The store only holds *display* identity; the real proof of who you are always comes from the server session (section 6). This is stated directly in the app layout's comments.

---

## 6. Authentication and authorization — the heart of the security model

This is the part the rest of the document builds toward. Two terms are constantly confused, so define them precisely:

- **Authentication ("authn")** — proving *who you are*. "Is this really Priya?" Answered by logging in with a password.
- **Authorization ("authz")** — deciding *what you are allowed to do*. "Priya is signed in, but may she see Verma Retail's data?" Answered by checking roles and ownership.

StitchPay implements both, in layers. It uses **Supabase Auth**, the login service bundled with Supabase.

### 6.1 The concepts you need first

- **Session** — the state of "being logged in." After you sign in, the server issues proof that persists across page loads so you do not re-enter your password on every click.
- **JWT (JSON Web Token)** — the specific form that proof takes. A JWT is a digitally **signed** string containing your user id and an expiry time. "Signed" means Supabase stamped it with a secret key; anyone can read a JWT, but no one can forge or alter one without the key. If the contents were changed, the signature no longer matches and the token is rejected.
- **Cookie** — a small piece of data the browser stores and automatically sends back to the server with every request to that site. StitchPay stores the session token in cookies.
- **Why cookies and not localStorage:** localStorage is only readable by JavaScript in the browser — the **server** cannot see it. Since this app makes security decisions *on the server*, the session must live somewhere the server receives automatically on every request: a cookie. This is exactly what the `@supabase/ssr` library arranges.
- **SSR (Server-Side Rendering)** — rendering pages on the server. `@supabase/ssr` is Supabase's helper for making auth work correctly in a server-rendered app by keeping the session in cookies that both browser and server can access.
- **Multi-tenancy** — one running app serving multiple independent customers ("tenants") whose data must never mix. Here each **Merchant** is a tenant.
- **IDOR (Insecure Direct Object Reference)** — a common vulnerability where a signed-in user accesses someone else's data by supplying a different id (e.g. changing `storeId=A` to `storeId=B` in a request). Preventing IDOR is the whole point of the authorization layer in section 6.7.

### 6.2 The two Supabase clients (`lib/supabase/`)

A "client" here is a configured object that talks to Supabase. The app needs two because browser and server read cookies differently.

**Browser client** (`client.ts`) — used inside Client Components like the login form:

```ts
import { createBrowserClient } from '@supabase/ssr';

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
```

- `process.env.NEXT_PUBLIC_SUPABASE_URL` reads the Supabase project address from the environment. The `NEXT_PUBLIC_` prefix is a Next.js convention meaning "this value is safe to expose to the browser."
- The **anon key** ("anonymous public key") is a *public* key that identifies the project. It is safe in the browser because on its own it grants no special access — real permissions come from the signed-in session and Supabase's server-side rules.
- The trailing `!` is TypeScript's **non-null assertion**: "trust me, this value is not null." Used because these env vars are guaranteed to be set at runtime.

**Server client** (`server.ts`) — used in Server Components, Server Actions, and route handlers:

```ts
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(URL, ANON_KEY, {
    cookies: {
      getAll() { return cookieStore.getAll(); },
      setAll(cookiesToSet) { /* write refreshed cookies */ },
    },
  });
}
```

The difference: the server client is handed functions (`getAll` / `setAll`) that read and write the session cookie through Next.js's server-side `cookies()` API. That is how the server sees the same session the browser holds. (`async`/`await` appear here because reading cookies on the server is asynchronous — the code waits for the value; see the glossary.)

### 6.3 The Proxy — the guard on every request (`proxy.ts`)

In this version of Next.js, the file that runs on **every** incoming request before the page loads was renamed from `middleware` to **`proxy`**. (A code comment flags this explicitly, because a `middleware.ts` file would now be silently ignored.) The exported function is named `proxy`:

```ts
export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|...).*)'],
};
```

- `config.matcher` is a **regular expression** (a pattern language for matching text) listing which URLs the proxy runs on. This pattern means "every path *except* API routes, build assets, and static images." So it runs on all real pages.
- All the work is delegated to `updateSession` in `lib/supabase/proxy-session.ts`.

**`updateSession` does two jobs on every request:**

```ts
export async function updateSession(request: NextRequest) {
  const response = NextResponse.next();
  const supabase = createServerClient(URL, ANON_KEY, { cookies: { getAll, setAll } });

  // Revalidate the token AND refresh the session cookie:
  const { data: { user } } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isProtected = PROTECTED_PREFIXES.some((p) => path === p || path.startsWith(p + '/'));

  if (!user && isProtected) return NextResponse.redirect(/login);
  if (user && path === '/login') return NextResponse.redirect(/dashboard);
  return response;
}
```

1. **Refresh the session.** `supabase.auth.getUser()` contacts Supabase to *revalidate* the token (confirm the signature is valid and not expired) and issues a fresh cookie if needed, so sessions do not silently expire mid-use. A code comment warns: run nothing between creating the client and calling `getUser()`, because that call is what refreshes the cookie.
2. **Guard routes optimistically.** `PROTECTED_PREFIXES` is the list of console paths (`/dashboard`, `/customers`, etc.). If there is no user and the path is protected → redirect to `/login`. If there *is* a user and they are on `/login` → send them to `/dashboard`. This is the first line of defense: unauthenticated visitors never even reach the console pages.

**Why "optimistic":** the proxy is a fast gate, but it is deliberately *not* the only check. Server Actions add a second, authoritative check (section 6.6), because a Server Action can be called directly, bypassing page navigation and therefore the proxy's redirect.

### 6.4 The session helpers (`lib/auth/session.ts`)

This file turns "there is a Supabase session" into "here is the StitchPay user, with their role and merchant."

```ts
export const getAuthUser = cache(async () => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user;
});
```

- `getUser()` again **revalidates the JWT with Supabase**, so this is a trustworthy check, not merely "a cookie exists." (Reading a cookie only tells you a token is present; `getUser()` proves it is genuine.)
- `cache(...)` is React's **per-request memoization**: if several parts of the code call `getAuthUser()` while handling the same request, the actual check runs once and the result is reused — avoiding redundant network calls to Supabase.

```ts
export async function requireSession() {
  const user = await getAuthUser();
  if (!user) throw new Error('Not authenticated. Please sign in.');
  return user;
}
```

`requireSession()` is the **authentication gate** every data action calls. If there is no valid session it throws an error, aborting the operation. A comment states why this matters: the proxy is not enough, because Server Actions are "directly-callable POST endpoints."

```ts
export const getCurrentAppUser = cache(async (): Promise<User | null> => {
  const authUser = await getAuthUser();
  if (!authUser || !prisma) return null;
  const u = await prisma.user.findUnique({
    where: { supabaseUserId: authUser.id },
    include: { assignedStores: true },
  });
  if (!u) return null;
  return { id: u.id, email: u.email, role: u.role, merchantId: u.merchantId,
           assignedStoreIds: u.assignedStores.map((s) => s.id), ... };
});
```

This is the **link between the two identity systems**. Supabase Auth knows a login by its own `authUser.id`. StitchPay's own `User` table stores the role, merchant, and store scope. The connection is the `supabaseUserId` column: `findUnique({ where: { supabaseUserId: authUser.id } })` looks up the app user whose `supabaseUserId` equals the signed-in Supabase id. `include: { assignedStores: true }` also fetches the related stores in the same query (Prisma's way of doing a JOIN). If no app user is linked, it returns null — handled gracefully at login.

### 6.5 The login flow, end to end

1. A visitor opens `/login` (`app/login/page.tsx`, a Client Component).
2. They submit email + password. `handleLogin` calls the **browser** Supabase client:
   ```ts
   const supabase = createClient();
   const { error } = await supabase.auth.signInWithPassword({ email, password });
   ```
   `signInWithPassword` sends the credentials to Supabase. If correct, Supabase returns a session and `@supabase/ssr` **stores it in cookies** (not localStorage — so the server can read it).
3. On success the page calls `router.replace('/dashboard')` then `router.refresh()`. The refresh forces a fresh server round-trip so the proxy and server now see the new session cookie.
4. The request for `/dashboard` hits `proxy.ts` → `updateSession`, which sees a valid user and lets it through.
5. `app/(app)/layout.tsx` (the console layout) then runs its verification: it calls the Server Action `getCurrentUser()`, which internally calls `getCurrentAppUser()`. This confirms the session on the server and finds the linked app user. Only then does it "hydrate" the client store with the user's identity and load the stores they may see.
6. If the session is valid but **not linked** to any app user, the layout signs the user out and returns them to `/login?reason=unlinked` with an explanatory message. A comment explains this specifically prevents an infinite redirect loop between the proxy and the layout.

The login page also shows **demo account** cards (Owner/Cashier for two different merchants). Their purpose is stated in the code: two merchants are included so data isolation is visible immediately — signing in as each shows only that merchant's data.

### 6.6 Server Actions — the single secured entry point (`lib/actions.ts`)

**What a Server Action is:** a function marked with `'use server';` that runs **only on the server** but can be called directly from client code as if it were local. Under the hood, Next.js turns each into a secure server endpoint. Client components import them like this:

```ts
import * as dbService from '@/lib/actions';
```

so every UI call site (`dbService.getCustomers(...)`) routes through the server. A comment in the file records *why this exists*: previously the data layer ran in the browser, where Prisma (which needs the database URL and server environment) could never actually execute, so everything silently fell back to the mock. Moving data access into Server Actions is what makes the real database work.

**Every action enforces the security model in order:**

```
1. requireSession()  → authentication: a valid Supabase session must exist.
2. authContext()     → resolves the caller's REAL app user from that session.
3. assert*()         → authorization: the target store/customer/user must belong
                       to the caller's merchant (and, for staff, assigned stores).
```

Two more protections in the same file:

- **Input validation.** `validateTransactionInput` re-checks amounts on the server even though the UI also validates: a crafted direct call could otherwise record negative revenue or a split whose parts do not add up. The rule is that the server never trusts the client.
- **Never trust client-supplied ids.** A comment states that client-supplied `merchantId`/`userId` are ignored and overridden with the session's own identity — this is what blocks IDOR.

### 6.7 Authorization helpers (`lib/auth/authz.ts`)

Where `session.ts` answers "who are you," this file answers "may you touch *this* record." Key functions:

```ts
export async function authContext(): Promise<User | null> {
  if (!useDb()) return null;               // demo mode: no real tenant to protect
  const user = await getCurrentAppUser();
  if (!user) throw new Error('Not authorized: your account is not linked to a merchant.');
  return user;
}
```

`authContext()` returns the caller's real user when a real database is in use, or `null` in demo mode (so the zero-config demo still works without login barriers).

```ts
export function assertRole(user: User, roles: Role[]): void {
  if (!roles.includes(user.role as Role))
    throw new Error('Not authorized: you do not have permission for this action.');
}
```

`assertRole` enforces **role-based access control (RBAC)** — e.g. only an `OWNER` may delete a store. It throws if the user's role is not in the allowed list.

```ts
export async function accessibleStoreIds(user: User): Promise<string[]> {
  if (user.role === 'OWNER' || !user.assignedStoreIds?.length) {
    const stores = await prisma.store.findMany({
      where: { merchantId: user.merchantId }, select: { id: true },
    });
    return stores.map((s) => s.id);
  }
  return user.assignedStoreIds;
}
```

This computes exactly which stores a user may access: an **owner** (or staff with no explicit assignment) gets every store *in their own merchant*; a scoped cashier gets only their assigned stores. Note the query is always filtered by `merchantId: user.merchantId`, so it can never return another merchant's stores.

The remaining `assert*` functions each enforce **tenant isolation** for a target record:

- `assertStoreAccess(user, storeId)` — throws unless `storeId` is in the user's accessible list.
- `assertCustomerAccess(user, customerId)` — looks up the customer's store, then reuses `assertStoreAccess`.
- `assertUserInMerchant(user, targetUserId)` — throws unless the target user shares the caller's merchant.

Together these are what stop a signed-in user of Merchant A from reading, editing, or deleting Merchant B's data by passing arbitrary ids — the IDOR defense named explicitly in the code comments.

### 6.8 Provisioning demo logins (`scripts/provision-auth.mjs`)

Seeding the database creates `User` rows, but those are just app records — they have no password and no Supabase Auth account, so nobody could actually log in. This script bridges that gap. It uses the **service-role key** — a *secret* Supabase key with administrative power, used only on the server/script, never in the browser:

```js
const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
```

For each seeded app user it: (a) creates a Supabase Auth account with the demo password (or reuses one if the email already exists), then (b) writes that Auth account's id back into the app user's `supabaseUserId` column — completing the link that `getCurrentAppUser` relies on. The script is **idempotent**: running it repeatedly is safe because it reuses existing accounts rather than duplicating them. `AUTH_SETUP.md` notes it must be re-run after any re-seed, because re-seeding recreates the `User` rows and clears the link.

### 6.9 The layered defense, summarized

| Layer | File | Question it answers | What happens if it fails |
|-------|------|---------------------|--------------------------|
| Route guard (proxy) | `proxy.ts` / `proxy-session.ts` | Is there a session for this page? | Redirect to `/login` |
| Authentication gate | `lib/auth/session.ts` (`requireSession`) | Is the session genuinely valid? | Action throws, aborts |
| Identity resolution | `session.ts` (`getCurrentAppUser`) | Which app user is this? | Treated as not-logged-in |
| Authorization | `lib/auth/authz.ts` (`assert*`) | May this user touch this record? | Action throws "Not authorized" |
| Input validation | `lib/actions.ts` | Is the submitted data well-formed? | Action throws, nothing saved |

No single layer is trusted alone; the design assumes each could be bypassed and puts an independent check behind it. This is called **defense in depth**.

---

## 7. How one full request flows (recording a payment)

Putting it together, here is what happens when a signed-in cashier records a ₹500 split payment (₹300 UPI + ₹200 cash):

1. The cashier clicks "Record Payment"; the `RecordPaymentModal` (a Client Component using a Radix dialog) opens and validates the amounts in the browser for quick feedback.
2. On submit, the client calls the Server Action `dbService.addTransaction(...)`.
3. On the server, the action runs `requireSession()` (authn), `authContext()` (identity), `assertStoreAccess()` (authz — is this the cashier's store?), and `validateTransactionInput()` (does ₹300 + ₹200 equal ₹500, and are all amounts positive?).
4. It then calls `dbService.addTransaction` in `lib/db.ts`, which runs a **database transaction** (`prisma.$transaction(...)`) — a group of writes that all succeed or all fail together, so a sale can never be half-recorded. Inside it: creates the Transaction and its PaymentMethod rows, computes loyalty points from the store's active `RewardRule`s, updates the customer's `LoyaltyAccount` and tier, and updates the day's `DailySummary`.
5. The result returns to the client, the Zustand store's `dataVersion` is bumped so the dashboard re-fetches, and the new sale appears.

The `dbOp` wrapper in `lib/db.ts` deserves one note: if a real database is configured and a query throws, the error is **propagated**, never silently swallowed into the mock. A comment explains the reason — the old behavior could fabricate fake seeded data (or lose a real write) while the UI reported success, which is unacceptable for financial data. The mock is used *only* when no database is configured at all.

---

## 8. Glossary

- **API** — a defined way for programs to talk to each other.
- **Asynchronous / `async` / `await`** — code that waits for a slow operation (network, database) without freezing everything else. `await` pauses until the result arrives; a function using it is marked `async`.
- **Cascade delete** — automatically deleting related rows when a parent is deleted.
- **Client Component** — a component that runs in the browser (`'use client';`).
- **Cookie** — data the browser stores and resends to the server on every request.
- **Enum** — a type restricted to a fixed set of named values.
- **Environment variable** — configuration/secret stored outside the code (in `.env`).
- **Foreign key** — a column holding another table's id, linking rows.
- **Framework / Library** — a framework gives structure and calls your code; a library is code you call into.
- **Hook** — a React `use*` function giving components memory and behavior.
- **IDOR** — accessing others' data by changing an id in a request; blocked by the `assert*` checks.
- **JSX** — HTML-like markup written inside component code.
- **JWT** — a signed, tamper-evident token proving who is logged in.
- **Migration** — a versioned, recorded change to the database structure.
- **Multi-tenancy** — one app serving many isolated customers (here, Merchants).
- **ORM** — a library mapping database rows to code objects (Prisma).
- **Primary key** — the unique identifier column of a table (`@id`).
- **Proxy** — this Next.js version's renamed "middleware"; runs on every request.
- **RBAC** — role-based access control; permissions decided by role.
- **Server Action** — a `'use server';` function callable from the client but executed on the server.
- **Server Component** — a component that runs only on the server (the default).
- **Session** — the persisted state of being logged in.
- **SSR** — rendering pages on the server.
- **State** — data the UI remembers while running (held in Zustand).
- **Union type** — a TypeScript type that must be one of several listed options.
- **UUID** — a long random unique identifier, safer than sequential numbers.

---

*This document describes the codebase as of the current build. The security model (authentication + route protection + session-verified, authorization-checked Server Actions) is implemented in `proxy.ts`, `lib/supabase/`, `lib/auth/`, and `lib/actions.ts`; see `SECURITY-AUDIT-FIXES.md`, `AUTH_SETUP.md`, and `SUPABASE_SETUP.md` for setup and audit history.*
