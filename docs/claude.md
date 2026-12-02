# Claude Project Progress Log

This file records implementation progress and verification results. The product requirements remain defined by `Overview.md`, `Architecture.md`, and `Design.md`.

## Completed — Milestone 1.1: Foundation & Design System

- Initialized Next.js 15 App Router with TypeScript, Tailwind CSS, `shadcn/ui`-compatible project structure, Lucide icons, Zod, Prisma, and Supabase packages.
- Added responsive design tokens from `Design.md` in `src/app/globals.css` and `tailwind.config.ts`:
  - Warm neutral canvas and surfaces
  - Deep Tailored Navy primary color
  - Semantic status colors and pastel status tints
  - 8px controls, 12px cards, hairline borders, and no heavy card shadows
- Added Inter and Noto Sans Myanmar fonts, Burmese-safe zero letter-spacing rules, relaxed line heights, and `tabular-nums` support.
- Added bilingual English/Myanmar dictionaries in `messages/en.json` and `messages/mm.json` with `next-intl` request configuration and locale middleware.
- Added PWA metadata, manifest, theme color, Apple web-app metadata, and `public/icon.svg`.
- Implemented Supabase Auth browser/server clients, login/logout actions, session middleware, `requireUser`, `requireOwner`, and `assertOwner`.
- Implemented responsive authenticated app shell with:
  - Desktop sidebar
  - Mobile bottom navigation
  - EN / မြန်မာ switcher
  - Role-aware navigation
  - Owner-only route layout protection
- Added login, dashboard, and protected placeholder pages for POS, orders, stock, ledgers, expenses, suppliers, closing, reports, and settings.
- Added complete Prisma schema in `prisma/schema.prisma` for branches, users, catalog, variants, stock, sales, COD/payments, returns, suppliers, purchase orders, ledgers, expenses, and accounting periods.
- Added Supabase owner-only RLS policies in `prisma/sql/owner-rls.sql`.
- Added idempotent seed data in `prisma/seed.ts` for Main Store, all 9 categories and size templates, common colors, all 41 documented products, and default expense categories.
- Added Decimal-safe accounting helpers in `src/lib/accounting.ts`.
- Added strictly typed ItemCode generation/parsing in `src/lib/item-code.ts`.
- Added staff-safe DTO projection and sensitive-field stripping helpers in `src/lib/security.ts`.
- Added `.env.example` with all required Supabase, Prisma, and app URL keys.

## Verification

Passed:

```bash
npx prisma validate
npx tsc --noEmit
npm run build
```

Prisma validation requires `DATABASE_URL` and `DIRECT_URL` to be populated. Production Supabase values still need to be supplied in `.env` before migrations or seeding.

## Deferred by scope

The following are intentionally not implemented in Milestone 1.1:

- Stock CRUD and restocking UI
- POS checkout and split payments
- Online COD workflow and settlement
- Returns and exchanges
- Payment ledgers and expense entry UI
- Suppliers and purchase orders
- Monthly/annual closing and reports

These belong to later milestones defined in `Overview.md`.

## Provisioning notes

After creating Supabase Auth users, insert matching rows into `public.users` with `OWNER` or `STAFF` roles and the `MAIN` branch. Run `prisma/sql/owner-rls.sql` in Supabase SQL Editor after the Prisma schema is migrated.

## Completed — Milestone 1.2: Stock Management, Product Catalog & Auto-Generated Variants

- Replaced the `/stock` placeholder with a live server-backed stock ledger using `src/lib/stock-data.ts` and `src/components/stock/stock-client.tsx`.
- Added stock summary cards for variants, pieces, low stock, out of stock, and owner-only total valuation.
- Added barcode-ready search across ItemCode, English product names, and Burmese product names.
- Added category, color, size, and stock-status filters.
- Added responsive desktop table and mobile stock cards with owner-only `Amt` and `T.Amt` columns.
- Added staff-safe server serialization: staff payloads do not contain average costs, unit costs, total values, or stock valuation.
- Added staff-readable Products and Colors catalog tabs while keeping mutation controls owner-only.
- Added owner-only product create/edit forms with category-local sequence assignment, selling price, cost, active state, and Coat One-Set split links.
- Added owner-only color creation with validated uppercase color codes and optional hex values.
- Added owner-only bulk variant generation using `src/lib/item-code.ts`, category `default_sizes`, selectable colors, custom sizes, preview codes, duplicate skipping, and zero-stock branch rows inside a Prisma transaction.
- Added owner-only stock adjustments for RESTOCK, ADJUSTMENT, and DAMAGED movements with Zod validation, negative-stock protection, Weighted Average Cost recalculation, and immutable `stock_movements` audit records inside a Prisma transaction.
- Added movement history modal with owner-only unit-cost visibility.
- Added all Milestone 1.2 UI copy to `messages/en.json` and `messages/mm.json`.

### Milestone 1.2 verification

Passed:

```bash
npx tsc --noEmit
npm run build
```

- Monthly/annual closing and reports

## Completed — Milestone 2.1: UI Polish, Audit Log & POS Checkout

- Corrected root font wiring so `Inter` and `Noto Sans Myanmar` are attached through `next/font/google` CSS variables and used by the global sans stack, preserving zero letter-spacing for Myanmar text.
- Reorganized the desktop sidebar with Operations links first and the muted Owner divider above Dashboard; added the owner-only System Logs navigation item.
- Added the append-only `AuditLog` Prisma model mapped to `audit_logs`, with actor snapshots, branch/entity indexes, action/time indexes, JSON metadata, and no update/delete application actions.
- Added owner-only `audit_logs` RLS read policy in `prisma/sql/owner-rls.sql`.
- Added transaction-compatible `logSystemEvent()` in `src/lib/audit.ts`.
- Wired audit events into authentication, catalog product/color changes, variant generation, stock adjustments, set splitting, and sale creation.
- Added owner-only `/owner/logs` with server-side role protection, action/entity/search filters, responsive desktop/mobile views, and metadata details viewer.
- Replaced `/pos` placeholder with a responsive counter POS interface with ItemCode Enter-to-add, search/category filtering, live stock availability, capped cart quantities, editable prices, discounts, delivery fees, channel selection, online customer/COD fields, split Cash/KBZPay/AYA Pay payments, recent sales, receipt modal, and 80mm print action.
- Added atomic `checkoutSale()` with locked-period guard, live stock recheck, invoice numbering, customer reuse, Decimal-safe sale snapshots/profit, stock movements, payment rows, ledger inflows, and `SALE_CREATED` audit logging.
- Added atomic `splitCoatSet()` for owner and staff with matching color/size variant creation, WAC-safe 65/35 set-cost splitting, stock movements, and `SET_SPLIT` audit logging.
- Added POS server data projections in `src/lib/pos-data.ts`; staff responses omit cost, profit, and ledger-sensitive fields.
- Added bilingual POS and system-log dictionary entries to `messages/en.json` and `messages/mm.json`.
- Updated `docs/Overview.md` and `docs/Architecture.md` with audit-log requirements for this and future milestones.

### Milestone 2.1 verification

Passed:

```bash
npx prisma generate
npx prisma validate
npx tsc --noEmit
npm run build
```

Before using these features against the live Supabase database, apply the updated schema and RLS SQL:

```bash
npx prisma db push
npx prisma generate
```

Then run `prisma/sql/owner-rls.sql` in the Supabase SQL Editor. The updated schema includes `audit_logs` and the `SALE` ledger source enum value.

## Still deferred by scope

The following remain intentionally deferred:

- Payment Ledger management UI
- Expenses
- Suppliers and purchase orders
- Monthly/annual closing and reports

## Completed — Milestone 2.2: Online Orders, Receivables & Returns

- Replaced `/orders` with responsive online/COD order, receivables, and returns workspace with summary KPIs, filters, customer detail view, payment history, and delivery status controls.
- Added transaction-safe `updateDeliveryStatus()` with locked-period checks, shipment progression, failed unpaid-COD restocking, stock movement records, and audit events.
- Added transaction-safe `recordSalePayment()` for COD settlement and deposit/credit collection with payment ledger inflows and audit metadata.
- Added transaction-safe `processSaleReturn()` with exact returned-item JSON tracking, duplicate-return quantity guards, exchange stock movements, replacement stock checks, wallet/cash ledger movements, and audit events.
- Added staff-safe order serialization without cost, profit, or ledger balance fields.
- Added bilingual order dictionary entries.

### Milestone 2.2 verification

Passed:

```bash
npx prisma generate
npx prisma validate
npx tsc --noEmit
```

The schema adds nullable/backward-compatible `sale_returns.return_items` and defaulted `sale_returns.refund_amount`. Apply the schema before using this milestone against the database:

```bash
npx prisma db push
npx prisma generate
```

The owner RLS SQL remains applicable; no owner ledger management UI was added in this milestone.

## Completed — Milestone 3.1: Owner Ledger, Expenses & Return UI

- Added reusable `SaleReturnModal` with refund/exchange modes, returned-item quantity selection, replacement stock selection, editable replacement pricing, price-difference handling, payment/refund method selection, and required reason input.
- Wired exchange/refund access into `/orders` detail views and `/pos` receipt views while preserving staff-safe projections.
- Replaced owner ledger placeholder with owner-only account summaries, filters, ledger rows, manual entries, and account transfers.
- Added owner-only expense tracker with expense recording, category filtering, account filtering, category creation, and responsive expense rows.
- Added `recordManualLedgerEntry`, `recordAccountTransfer`, `recordExpense`, `createExpenseCategory`, and `toggleExpenseCategory` with Zod validation, locked-period guards, chronological backdate protection, transaction-scoped ledger updates, and audit events.
- Added active/inactive state for expense categories and bilingual finance dictionary entries.

### Milestone 3.1 verification

Passed:

```bash
npx prisma generate
npx prisma validate
npx tsc --noEmit
npm run build
```

The schema adds `expense_categories.is_active`. Apply the schema before using these features against the database:

```bash
npx prisma db push
npx prisma generate
```

Remaining deferred scope: Suppliers/Purchase Orders, Period Closing, Reports, live Owner Dashboard analytics, and any future recalculation workflow for intentionally rejected backdated ledger entries.

## Completed — Milestone 3.2: Suppliers, Purchase Orders & Payables

- Replaced `/owner/suppliers` with an owner-only procurement workspace covering purchase orders, unpaid payables, supplier directory, KPI summaries, supplier details, and responsive layouts.
- Added owner-only `createSupplier()` and `updateSupplier()` with Zod validation and audit events.
- Added atomic `createPurchaseOrder()` with supplier validation, locked-period protection, chronological ledger protection, PO numbering, purchase-order items, automatic stock restocking, WAC recalculation, RESTOCK movements, optional initial supplier payment, ledger outflow, and audit metadata.
- Added atomic `recordSupplierPayment()` with balance validation, locked-period and chronological guards, payable status updates, ledger outflow, and audit logging.
- Added Decimal-safe owner-only supplier and purchase-order projections, including itemized PO details and payment history.
- Added bilingual supplier/procurement dictionary entries.

### Milestone 3.2 verification

Passed:

```bash
npx prisma generate
npx prisma validate
npx tsc --noEmit
npm run build
```

No schema changes were required for Milestone 3.2, so no additional `prisma db push` is needed beyond the existing Milestone 3.1 schema update. Remaining Phase 4 scope is Period Closing, Reports, and live Owner Dashboard analytics.

## Completed — Milestone 4.1: Monthly & Annual Closing + Live Owner Dashboard

### Period closing (`/owner/closing`)

- Replaced the placeholder with an owner-only monthly and annual closing workspace.
- Added shared Decimal-safe `calculateClosingSummary()` for period stock valuation, gross sales, refunds, net sales, COGS (with returned-item cost reversal), gross profit/margin, operating expenses, net profit, ending `KBZPay`/`AYAPay`/`Cash` balances, and open receivables/payables.
- Opening stock uses the prior locked monthly period's `closing_stock_value`, falling back to `0` when no prior lock exists.
- Operating expenses include only `payment_ledgers.source_type = EXPENSE`; `TRANSFER_*` and `SUPPLIER_PAYMENT` outflows are excluded.
- Monthly preview includes year/month selectors, financial summary cards, wallet reconciliation with optional actual phone/drawer inputs and variance highlighting, and non-blocking open receivable/payable warnings with quick links to Ledger and Expenses.
- Added an explicit confirmation modal before locking, warning that dated transactions inside the period cannot be added or edited afterward.
- Added transactional `closeMonthlyPeriod()` with owner guards, Zod validation, duplicate-lock rejection, in-transaction recalculation, `accounting_periods` snapshot insert, and `MONTHLY_PERIOD_CLOSED` audit metadata.
- Added an annual workspace with a `Jan`–`Dec` readiness grid, locked/open status, monthly net profit, the locked-month count, unlocked-month list, and a 12-month roll-up.
- Added transactional `closeAnnualPeriod()` that requires all 12 monthly periods to be locked, rejects duplicate annual locks, sums the monthly snapshots, and emits `ANNUAL_PERIOD_CLOSED`.
- Added locked-period history tables/cards plus a printable Closing Statement modal with stock, profit/loss, and wallet breakdowns. Print styling uses `@media print` and an A4 page with app chrome hidden.
- Confirmed existing POS, Orders, Returns, Ledger, Expense, and Supplier guards already reject dates inside any `LOCKED` monthly or annual period.

### Live owner dashboard (`/owner/dashboard`)

- Replaced the placeholder with an owner-only executive dashboard and `Today` / `This Week` / `This Month` / `This Year` switcher (default `This Month`).
- Added the navy Net Profit hero card (gross profit, operating expenses, net margin), Sales Revenue (invoices and walk-in/online split), live Wallet & Cash balances with mini breakdown, and Stock Valuation (`T.Amt`) with pcs/low/out alerts.
- Added a lightweight CSS bar chart for daily or monthly net sales with hover titles, plus a payment-channel mix bar and MMK/percentage split for Cash, KBZPay, and AYA Pay inflows.
- Added receivables/payables attention panels with links to Orders, Suppliers, and Closing, plus top 6 low-stock active variants (`<= 2 pcs`).
- Added latest five sales and latest five audit events with status/action badges, profit, actors, timestamps, and links to Orders/Logs.
- All dashboard/closing loaders, pages, and Server Actions enforce `requireOwner()` and `assertOwner()`; Prisma `Decimal` values are serialized to strings before reaching Client Components.

### Shared/bilingual work

- Reused `src/lib/accounting.ts`, `src/lib/auth.ts`, `src/lib/audit.ts`, and existing ledger/stock/sales helpers without duplicating business logic.
- Added client-safe dictionary lookup backed by `messages/en.json` and `messages/mm.json`, with complete English/Myanmar copy for both workspaces.
- Kept the Prisma schema unchanged; no `prisma db push` is required for Milestone 4.1.

### Milestone 4.1 verification

Passed:

```bash
npx prisma generate
npx prisma validate
npx tsc --noEmit
npm run build
```

`next build` compiles all routes successfully, including `/owner/closing` and `/owner/dashboard`.

Milestone 4.2 remains the final scope: Annual Sales Reports (`/owner/reports`) and Store Settings (`/owner/settings`).

## Completed — Milestone 4.2 (Project Complete): Annual Reports, Analytics Exports & Store Settings

### Annual & period sales reports (`/owner/reports`)

- Replaced the placeholder with an owner-only analytics and export workspace, completing all planned application milestones.
- Added a year selector (default current year) with `This Year`, `Last Year`, `This Month`, and `Custom Date Range` presets, plus optional Category and Sales Channel (`ALL` / `WALK_IN` / `ONLINE`) filters. Query state is parsed and validated on the server page.
- Added **Export CSV** for the active tab with a UTF-8 BOM (`\uFEFF`) so Burmese product names open cleanly in Excel, and **Print Report** with a dedicated A4 `@media print` layer that hides app chrome.
- **Tab 1 — Annual Financial Roll-Up:** KPI strip (Annual Net Sales, COGS, Gross Profit + margin, Operating Expenses, Net Profit + margin), CSS 12-month net sales vs net profit bar chart, 12-month table (invoices, pcs, gross sales, refunds, net sales, COGS, gross profit, expenses, net profit, margin %, closing status) with bold Annual Total footer, payment channel mix (Cash / KBZPay / AYA Pay), and walk-in vs online channel split.
- **Tab 2 — Product & Margin Performance:** sortable product table/mobile cards ranked by volume, revenue, or profit with pcs, net revenue, COGS, gross profit, and margin; category performance breakdown across all categories.
- **Tab 3 — Size & Color Demand Curves:** per-category size demand bars with pcs and % share, and top colors with pcs, share, and net revenue, seeded from each category's configured default sizes.
- **Tab 4 — Slow-Moving / Dead Stock Alert:** `30` / `60` / `90` day threshold (default `60`), active in-branch variants with `current_pcs > 0` and no `SALE` movement inside the window, showing ItemCode, category, color/size, remaining pcs, stock value (`T.Amt`), last sold date / days idle or "Never Sold", plus total tied capital.
- Extracted shared `financialTotals()` and `parseReturnedItems()` in `src/lib/closing.ts` so reports reuse the exact closing P&L math (including returned-item cost reversal); `calculateClosingSummary()` now calls the shared helper with unchanged outputs.
- Report data is branch-scoped, respects `CANCELLED_RETURNED` exclusions, uses `payments` for the annual payment mix, year-window sales for the channel split, and resolved-range data for item-level analytics.

### Store, branch & team settings (`/owner/settings`)

- Replaced the placeholder with an owner-only configuration workspace.
- **Store & Branch:** edit the active branch `name`, `address`, and `phone` via `updateBranch` (`BRANCH_UPDATED`); list branches with active status and user counts, create a branch via `createBranch` (`BRANCH_CREATED`), and switch the logged-in owner's active branch via `switchActiveBranch` (`BRANCH_SWITCHED`).
- **Team & Access:** provisioned-user directory with full name, email, role, assigned branch, preferred language, and active status; `updateUserSettings` edits name, role, branch, language, and access (`USER_UPDATED`).
- **Safety guards:** self-demotion/deactivation is rejected, and demoting/deactivating the last active `OWNER` is rejected. This is enforced server-side inside the transaction (and hinted in the UI).
- Added a read-only staff-provisioning card explaining the two-step Supabase Auth + `public.users` flow.
- Added persisted personal language preference (`updatePreferredLanguage` → `public.users.preferred_lang`).
- Every settings mutation runs in a Prisma transaction with Zod validation, owner guards, and `logSystemEvent(tx, ...)` audit entries.
- 80mm POS receipts and printable closing statements now read the live branch `name`, `address`, and `phone` from the database.

### Shared/bilingual & security work

- Reused `src/lib/accounting.ts`, `src/lib/closing.ts`, `src/lib/auth.ts`, `src/lib/audit.ts`, and `src/lib/dictionary.ts`; no duplicated financial or period math.
- Added complete `reports` and `settings` sections (UI labels and CSV headers) to `messages/en.json` and `messages/mm.json`. Key coverage was verified programmatically: no missing keys in either locale and no English/Myanmar drift.
- Every reports/settings page, data loader, and Server Action enforces `requireOwner()` / `assertOwner()`; the owner layout also guards the whole owner area.
- All Prisma `Decimal` values are serialized to strings in DTOs before reaching Client Components; client files import DTO types with `import type`.
- Zero placeholders remain: every desktop/mobile nav target maps to a live module (`/pos`, `/orders`, `/stock`, `/owner/dashboard`, `/owner/ledger`, `/owner/expenses`, `/owner/suppliers`, `/owner/closing`, `/owner/reports`, `/owner/logs`, `/owner/settings`).
- Kept the Prisma schema unchanged; no `prisma db push` is required for Milestone 4.2.

### Milestone 4.2 verification

Passed:

```bash
npx prisma generate
npx prisma validate
npx tsc --noEmit
npm run build
```

`next build` compiles all routes successfully, including `/owner/reports` and `/owner/settings`. Both message files parse as valid JSON.

## Production Deployment Checklist (Vercel + Supabase)

1. **Supabase project:** create the project, then set `DATABASE_URL` (pooled connection, `?pgbouncer=true&connection_limit=1`) and `DIRECT_URL` (direct connection) for Prisma.
2. **Schema rollout:** run `npx prisma db push` (or `prisma migrate deploy` if migrations are adopted) against the production database, then `npx prisma generate`.
3. **Seed reference data:** provision the initial `branches` row, `categories`/`colors`/products/variants, chart of accounts, and the first `public.users` OWNER row matching a Supabase Auth user.
4. **Auth hardening:** enable email/password in Supabase Auth; create staff Auth users in the Supabase Dashboard, then provision matching `public.users` rows (role + branch) through `/owner/settings`.
5. **Vercel env vars:** set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `DATABASE_URL`, and `DIRECT_URL` for Production/Preview/Development as needed. Never expose the service-role key to the client.
6. **Deploy:** connect the repo to Vercel, build with `npm run build`, and confirm PWA manifest/icons load over HTTPS.
7. **Post-deploy smoke test:** verify login redirects, POS checkout + 80mm receipt, stock/orders, owner dashboard, ledger/expenses/suppliers, closing lock, reports CSV/print, and settings branch/team edits with audit entries in `/owner/logs`.
8. **Security review:** confirm STAFF accounts cannot open owner routes or invoke owner Server Actions, and rotate any credentials shared during setup.

## Completed — Milestone 4.3 (Release Candidate Ready)

Scope: POS counter polish, app-wide security/bilingual audit, and Vercel + Supabase deployment readiness. No changes to `prisma/schema.prisma` and no new migrations.

### POS counter & orders
- Hold/park cart: `localStorage` key `geton:pos:held:<branchId>` stores items, custom prices, discount, channel, delivery, customer fields, payments, and label. Added a badge count plus resume/discard drawer. Resume revalidates against live stock, clamps quantities, removes sold-out lines, and warns.
- Cash tendered/change: optional `Cash Received` helper shows `Change Due` or `Short by` in `tabular-nums`; it is receipt-only metadata and never mutates the recorded payment.
- Keyboard behavior: `/` focuses the scan/search box when not typing, `Esc` closes receipt/return/hold/held/order modals, barcode `Enter` clears + refocuses search, and not-found / 0-stock scans show localized toasts.
- Submit safety: synchronous ref locks plus disabled/loading states on POS checkout, Split Set, order status/payment, returns, ledger entries/transfers, expenses, purchase orders, supplier payments, closing, and stock mutations.
- Copy for Messenger/Viber added to the POS receipt and order detail; copies branch, invoice, date, itemized items (color/size, qty), subtotal, discount, delivery, grand total, paid, balance/COD, address, and shows `Copied!` / localized failure.
- 80mm receipt uses the live branch name/address/phone, cashier name, monospace text, and a print-isolation layer (`body.printing-receipt`) so only the receipt prints. Receipt never renders cost, profit, or wallet balances.
- Orders detail now shows subtotal/discount/delivery, wraps filters on mobile, uses a 1-column totals grid on small screens, and uses 44px close/action targets.

### Resilience
- Added `loading.tsx` (hairline skeleton matching the design system), `error.tsx` (client reset boundary), and `not-found.tsx` (localized 404) under `src/app/[locale]/(dashboard)/`.
- Implemented the previously non-functional mobile header Menu button as a slide-over drawer listing all owner/staff routes with Esc-to-close; bottom nav remains non-overlapping (main keeps `pb-24`, nav uses `h-bottomnav`).

### Security audit — leaks found and fixed
- **Defense-in-depth gap:** `owner-finance.actions.ts`, `stock.actions.ts` (product/color/variant/adjust mutations), and `supplier.actions.ts` called `requireOwner()` but did not assert owner role. Added `assertOwner(user)` to every owner action. `getMovements` remains staff-accessible but withholds `unitCost` unless OWNER. Internal helpers `openDate`/`ledgerEntry` remain unguarded because they are only callable inside already-guarded transactions.
- **Payload audit:** `/stock` returns `avgUnitCost`, `totalValue`, and `defaultCost` only for OWNER. `/pos` attaches `totalCost`, `netProfit`, and `costSnapshot` only for OWNER. `/orders` exposes no cost/profit/valuation fields at all. `owner-*` loaders are reachable only through the owner layout guard.
- **No client exposure:** verified no `NEXT_PUBLIC_*` variable references `SUPABASE_SERVICE_ROLE_KEY`.

### Bilingual & typography audit
- Programmatic `messages/en.json` ↔ `messages/mm.json` key parity: **OK** (no missing keys in either direction).
- Identical EN/MM strings are limited to intentional brand/placeholder values (`common.appName`, `common.mainStore`, `placeholder.title`); no raw translation keys are rendered.
- Global `body`, `button`, `input`, and `.mm` rules keep `letter-spacing: 0`; `.tabular-nums` is applied to money/Pcs columns and the new cash-change helper.

### Production readiness
- `src/lib/prisma.ts` uses the standard global singleton with production-appropriate logging.
- `next.config.ts` adds `poweredByHeader: false` and security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, `X-DNS-Prefetch-Control`) while retaining the next-intl plugin.
- Added `postinstall: prisma generate` so Vercel installs always produce a client.
- Added `README.md` with setup, scripts, environment checklist, security model, and deployment/post-deploy verification.

### Verification
```bash
npx prisma generate   # OK
npx prisma validate   # schema valid
npx tsc --noEmit      # no errors
npm run build         # success; all routes compiled
```

### Vercel environment checklist
- `DATABASE_URL` — pooled Supabase URL (`:6543`, `?pgbouncer=true&connection_limit=1`)
- `DIRECT_URL` — direct Supabase URL (`:5432`)
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_SITE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` — server-only, only for trusted scripts; never `NEXT_PUBLIC_*`

### Post-deploy verification
1. Run `npx prisma migrate deploy` (or `db push`) and seed reference data.
2. Create/confirm the first OWNER Auth user + `public.users` profile; verify STAFF cannot reach `/owner/*` or invoke owner actions.
3. POS: hold/resume/discard, cash change, `/` and Esc, double-click checkout, 80mm print, copy for chat.
4. Orders: payment collection, status changes, return flow, copy for chat.
5. Owner: ledger/transfers, expenses, POs, supplier payments, closing lock, reports, logs.
6. Mobile 375px overflow and touch-target check on `/pos`, `/orders`, `/stock`, `/owner/dashboard`.
7. Confirm security headers with `curl -I` and absence of `x-powered-by`.
8. Inspect STAFF network payloads for `/stock`, `/pos`, `/orders` to confirm no cost/profit fields.
