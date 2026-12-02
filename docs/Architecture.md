# Get On Fashion Store — Technical System Architecture

This document defines the technical architecture, database schema, transactional business rules, security model, and code organization for **Get On Fashion Store**. It serves as the primary technical blueprint for AI Coding Agents and developers.

---

## 1. High-Level Architecture & Design Principles
The system is a **Cloud-Native, Full-Stack Web Application (Online-Only)** built with a **Single-Entry, Multi-Ledger** transactional backend.

### Core Architectural Principles
1. **ACID Transactional Integrity:** Every stock-affecting or money-affecting action (Sale, COD Settlement, Set Split, Refund, Supplier Payment, Wallet Transfer) executes inside a single PostgreSQL database transaction (`prisma.$transaction`). Partial updates are strictly forbidden.
2. **Server-Side Security Enforcement:** Sensitive financial fields (`avg_unit_cost`, `cost_snapshot`, `line_profit`, ledger balances, expenses, supplier payables) are stripped at the Server Action / API and Database RLS layer for `STAFF` users—never hidden only in frontend CSS.
3. **Immutable Audit & Period Locking:** Historical `cost_snapshot` values are frozen at sale time. Once an `AccountingPeriod` is marked `LOCKED`, mutations with dates inside that locked range are rejected at the backend.
4. **Multi-Branch Ready from Day 1:** Every transactional and stock table includes a non-nullable `branch_id` foreign key, defaulted to the primary store (`Main Store`) so future branches require zero schema redesign.

---

## 2. Technology Stack

| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **Framework** | **Next.js 15+ (App Router) + TypeScript** | Unified full-stack architecture, Server Actions, strong typing for AI coding accuracy, and seamless desktop/mobile responsiveness. |
| **UI & Styling** | **Tailwind CSS + shadcn/ui + Lucide Icons** | Clean, accessible, mobile-first components (dialogs, sheets, responsive tables) that AI agents generate reliably. |
| **Internationalization** | **`next-intl` + `Noto Sans Myanmar`** | Clean EN/MM dictionary switching with proper Myanmar Unicode rendering across desktop and mobile browsers. |
| **Database** | **Supabase (PostgreSQL)** | ACID transactions for inventory/accounting accuracy, managed daily cloud backups, and built-in Row Level Security (RLS). |
| **ORM** | **Prisma ORM** | Type-safe schema migrations, strict relation modeling, and automated TypeScript client generation. |
| **Authentication** | **Supabase Auth** | Email/password login mapped to `public.users` (`OWNER` / `STAFF` roles and `branch_id`). |
| **Validation** | **Zod** | Shared runtime validation schemas for forms and Server Actions. |
| **Hosting & PWA** | **Vercel + Web App Manifest** | Fast edge delivery, zero-config CI/CD, and mobile "Add to Home Screen" capability. |

---

## 3. Auto-Generated `ItemCode` Specification
Every purchasable/sellable SKU maps to a unique `ProductVariant` record with an auto-generated `item_code`.

### Format
`[CATEGORY_CODE]-[3_DIGIT_SEQ]-[COLOR_CODE]-[SIZE]`

* **`CATEGORY_CODE`:** 3-letter uppercase code from `categories.code` (e.g., `PNT`, `COT`, `KCT`, `OUT`, `SHT`, `SPT`, `VST`, `SHO`, `ACC`).
* **`3_DIGIT_SEQ`:** Zero-padded sequential number unique within the category (`001`, `002`, ...), stored on `products.seq_number`.
* **`COLOR_CODE`:** 3-letter uppercase code from `colors.code` (e.g., `BLK`, `WHT`, `NVY`, `GRY`, or `STD` when color is not differentiated).
* **`SIZE`:** Uppercase alphanumeric size token (e.g., `29`, `32`, `M`, `2XL`, `48`, `FS`).

### Examples
* `PNT-001-STD-32` → Arrow Style Pant, Standard, Size 32
* `SHT-005-WHT-L` → Armani Shirt, White, Size L
* `KCT-001-NVY-52` → ခလေး coat 3pcs, Navy, Size 52
* `OUT-003-BLK-FS` → စွယ်တာ လည်ထောင်, Black, Free Size

### Barcode Compatibility
Codes use strictly uppercase ASCII alphanumeric characters and hyphens (`^[A-Z0-9-]+$`), making them natively compatible with **Code128** barcode labels and USB/Bluetooth keyboard-wedge scanners.

---

## 4. Relational Database Schema

### Group A: Branches & Users
1. **`branches`**
   * `id` (UUID, PK), `code` (VARCHAR, unique, e.g., `MAIN`), `name` (VARCHAR), `address` (TEXT), `phone` (VARCHAR), `is_active` (BOOLEAN, default `true`), `created_at` (TIMESTAMP)
2. **`users`**
   * `id` (UUID, PK — matches `auth.users.id`), `full_name` (VARCHAR), `email` (VARCHAR, unique), `role` (ENUM: `OWNER`, `STAFF`), `branch_id` (UUID, FK → `branches.id`), `preferred_lang` (ENUM: `en`, `mm`, default `mm`), `is_active` (BOOLEAN)

### Group B: Product Catalog & Inventory
3. **`categories`**
   * `id` (UUID, PK), `code` (VARCHAR(4), unique), `name_en` (VARCHAR), `name_mm` (VARCHAR), `default_sizes` (JSONB — e.g., `["M","L","XL","2XL","3XL"]`)
4. **`colors`**
   * `id` (UUID, PK), `code` (VARCHAR(4), unique), `name_en` (VARCHAR), `name_mm` (VARCHAR), `hex_code` (VARCHAR(7), nullable)
5. **`products`**
   * `id` (UUID, PK), `category_id` (UUID, FK → `categories.id`), `seq_number` (INT), `name_en` (VARCHAR), `name_mm` (VARCHAR), `default_cost` (DECIMAL(12,2)), `default_sell_price` (DECIMAL(12,2)), `custom_sizes` (JSONB, nullable — overrides category `default_sizes` for items like ZARA T-shirt or Sweater), `is_set` (BOOLEAN, default `false`), `split_top_product_id` (UUID, nullable, FK → `products.id`), `split_pant_product_id` (UUID, nullable, FK → `products.id`), `top_cost_ratio` (DECIMAL(4,2), default `0.65`), `is_active` (BOOLEAN)
   * *Unique Constraint:* `(category_id, seq_number)`
6. **`product_variants`**
   * `id` (UUID, PK), `product_id` (UUID, FK → `products.id`), `color_id` (UUID, FK → `colors.id`), `size` (VARCHAR(10)), `item_code` (VARCHAR(32), unique), `is_active` (BOOLEAN)
   * *Unique Constraint:* `(product_id, color_id, size)`
7. **`branch_stocks`**
   * `id` (UUID, PK), `branch_id` (UUID, FK → `branches.id`), `variant_id` (UUID, FK → `product_variants.id`), `current_pcs` (INT, default `0`), `avg_unit_cost` (DECIMAL(12,2), default `0`), `updated_at` (TIMESTAMP)
   * *Unique Constraint:* `(branch_id, variant_id)`
   * *Computed Valuation (`T.Amt`):* `current_pcs * avg_unit_cost`
8. **`stock_movements`**
   * `id` (UUID, PK), `branch_id` (UUID, FK), `variant_id` (UUID, FK), `movement_type` (ENUM: `OPENING`, `RESTOCK`, `SALE`, `RETURN_IN`, `EXCHANGE_IN`, `EXCHANGE_OUT`, `SET_SPLIT_OUT`, `SET_SPLIT_IN`, `DAMAGED`, `ADJUSTMENT`), `qty_change` (INT — positive for inflow, negative for outflow), `unit_cost` (DECIMAL(12,2)), `reference_type` (VARCHAR), `reference_id` (UUID, nullable), `note` (TEXT), `created_by` (UUID, FK → `users.id`), `created_at` (TIMESTAMP)

### Group C: Sales, Online COD, Credit/Deposits & Returns
9. **`customers`**
   * `id` (UUID, PK), `name` (VARCHAR), `phone` (VARCHAR, indexed), `address` (TEXT, nullable), `notes` (TEXT, nullable), `created_at` (TIMESTAMP)
10. **`sales`**
    * `id` (UUID, PK), `invoice_no` (VARCHAR, unique — e.g., `INV-202611-0001`), `branch_id` (UUID, FK), `sale_date` (DATE, indexed), `channel` (ENUM: `WALK_IN`, `ONLINE`), `customer_id` (UUID, nullable, FK → `customers.id`), `subtotal` (DECIMAL(12,2)), `extra_discount` (DECIMAL(12,2), default `0`), `delivery_fee` (DECIMAL(12,2), default `0`), `grand_total` (DECIMAL(12,2)), `total_cost` (DECIMAL(12,2)), `net_profit` (DECIMAL(12,2)), `paid_amount` (DECIMAL(12,2), default `0`), `balance_due` (DECIMAL(12,2), default `0`), `payment_status` (ENUM: `PAID`, `PARTIAL`, `UNPAID`, `REFUNDED`), `is_cod` (BOOLEAN, default `false`), `delivery_status` (ENUM: `NONE`, `PENDING`, `SHIPPED`, `DELIVERED`, `CANCELLED_RETURNED`), `delivery_name` (VARCHAR, nullable), `delivery_phone` (VARCHAR, nullable), `delivery_address` (TEXT, nullable), `note` (TEXT, nullable), `created_by` (UUID, FK → `users.id`), `created_at` (TIMESTAMP)
11. **`sale_items`**
    * `id` (UUID, PK), `sale_id` (UUID, FK → `sales.id`), `variant_id` (UUID, FK → `product_variants.id`), `pcs` (INT), `default_price_snapshot` (DECIMAL(12,2)), `actual_unit_price` (DECIMAL(12,2)), `line_total` (DECIMAL(12,2)), `cost_snapshot` (DECIMAL(12,2)), `line_profit` (DECIMAL(12,2))
12. **`sale_payments`**
    * `id` (UUID, PK), `sale_id` (UUID, FK → `sales.id`), `payment_date` (DATE), `method` (ENUM: `KBZPAY`, `AYAPAY`, `CASH`), `amount` (DECIMAL(12,2)), `payment_type` (ENUM: `IMMEDIATE`, `DEPOSIT`, `CREDIT_SETTLEMENT`, `COD_SETTLEMENT`), `note` (TEXT, nullable), `recorded_by` (UUID, FK → `users.id`), `created_at` (TIMESTAMP)
13. **`sale_returns`**
    * `id` (UUID, PK), `original_sale_id` (UUID, FK → `sales.id`), `branch_id` (UUID, FK), `return_date` (DATE), `return_type` (ENUM: `EXCHANGE`, `REFUND`), `returned_variant_id` (UUID, FK), `returned_pcs` (INT), `replacement_variant_id` (UUID, nullable, FK), `replacement_pcs` (INT, nullable), `price_difference` (DECIMAL(12,2), default `0`), `refund_or_topup_method` (ENUM: `KBZPAY`, `AYAPAY`, `CASH`, nullable), `reason` (TEXT), `processed_by` (UUID, FK → `users.id`), `created_at` (TIMESTAMP)

### Group D: Suppliers & Payables (Owner Only)
14. **`suppliers`**
    * `id` (UUID, PK), `name` (VARCHAR), `phone` (VARCHAR, nullable), `address` (TEXT, nullable), `note` (TEXT, nullable)
15. **`purchase_orders`**
    * `id` (UUID, PK), `po_no` (VARCHAR, unique), `branch_id` (UUID, FK), `supplier_id` (UUID, FK → `suppliers.id`), `po_date` (DATE), `total_amount` (DECIMAL(12,2)), `paid_amount` (DECIMAL(12,2), default `0`), `balance_due` (DECIMAL(12,2)), `status` (ENUM: `PAID`, `PARTIAL`, `UNPAID`), `note` (TEXT, nullable), `created_by` (UUID, FK)
16. **`purchase_order_items`**
    * `id` (UUID, PK), `po_id` (UUID, FK → `purchase_orders.id`), `variant_id` (UUID, FK), `pcs` (INT), `unit_cost` (DECIMAL(12,2)), `line_total` (DECIMAL(12,2))
17. **`supplier_payments`**
    * `id` (UUID, PK), `po_id` (UUID, FK → `purchase_orders.id`), `payment_date` (DATE), `method` (ENUM: `KBZPAY`, `AYAPAY`, `CASH`), `amount` (DECIMAL(12,2)), `note` (TEXT, nullable), `created_by` (UUID, FK)

### Group E: Owner Ledgers, Expenses & Period Closing (Owner Only)
18. **`expense_categories`**
    * `id` (UUID, PK), `name_en` (VARCHAR), `name_mm` (VARCHAR), `is_owner_drawing` (BOOLEAN, default `false`)
19. **`payment_ledgers`**
    * `id` (UUID, PK), `branch_id` (UUID, FK), `entry_date` (DATE, indexed), `account` (ENUM: `KBZPAY`, `AYAPAY`, `CASH`), `subject` (VARCHAR), `in_amount` (DECIMAL(12,2), default `0`), `out_amount` (DECIMAL(12,2), default `0`), `running_balance` (DECIMAL(12,2)), `source_type` (ENUM: `OPENING`, `SALE_PAYMENT`, `SALE_REFUND`, `SUPPLIER_PAYMENT`, `EXPENSE`, `TRANSFER_IN`, `TRANSFER_OUT`, `MANUAL`), `expense_category_id` (UUID, nullable, FK → `expense_categories.id`), `reference_id` (UUID, nullable), `created_by` (UUID, FK), `created_at` (TIMESTAMP)
20. **`accounting_periods`**
    * `id` (UUID, PK), `branch_id` (UUID, FK), `period_type` (ENUM: `MONTHLY`, `ANNUAL`), `start_date` (DATE), `end_date` (DATE), `status` (ENUM: `OPEN`, `LOCKED`), `opening_stock_value` (DECIMAL(14,2)), `closing_stock_value` (DECIMAL(14,2)), `total_sales` (DECIMAL(14,2)), `total_cogs` (DECIMAL(14,2)), `gross_profit` (DECIMAL(14,2)), `total_expenses` (DECIMAL(14,2)), `net_profit` (DECIMAL(14,2)), `ending_kbz_balance` (DECIMAL(14,2)), `ending_aya_balance` (DECIMAL(14,2)), `ending_cash_balance` (DECIMAL(14,2)), `closed_by` (UUID, nullable, FK), `closed_at` (TIMESTAMP, nullable)
    * *Unique Constraint:* `(branch_id, period_type, start_date, end_date)`

---

## 5. Core Transactional Business Rules

### 5.1 Weighted Average Cost (WAC) on Restock
When a `purchase_order_item` adds `new_pcs` at `new_cost` to an existing stock of `old_pcs` at `old_avg_cost`:
$$\text{new\_avg\_cost} = \frac{(\text{old\_pcs} \times \text{old\_avg\_cost}) + (\text{new\_pcs} \times \text{new\_cost})}{\text{old\_pcs} + \text{new\_pcs}}$$
If `old_pcs <= 0`, `new_avg_cost = new_cost`.

### 5.2 Flexible Pricing & Profit Calculation
* Selling price is never locked to `default_sell_price`; staff enter or adjust `actual_unit_price` per item (supporting both discounts and markups).
* For every `sale_item`:
  * `line_total = pcs * actual_unit_price`
  * `cost_snapshot = branch_stocks.avg_unit_cost` (captured at checkout)
  * `line_profit = line_total - (pcs * cost_snapshot)`
* For the `sale` header:
  * `net_profit = SUM(sale_items.line_profit) - extra_discount` (Delivery fee is tracked separately so pass-through courier fees do not inflate product profit).

### 5.3 Coat Set Unbundling (`Split Set`)
When splitting `N` units of a Coat One-Set (same `color_id` and `size`) inside a single DB transaction:
1. Validate `branch_stocks.current_pcs >= N` for the Set variant.
2. Decrement Set variant by `N` (`SET_SPLIT_OUT`).
3. Ensure matching `(color_id, size)` variants exist for `split_top_product_id` and `split_pant_product_id` (auto-creating their `item_code` if needed).
4. Split cost using `top_cost_ratio` (default 65% top / 35% pant; editable):
   * `top_cost = set_avg_cost * top_cost_ratio`
   * `pant_cost = set_avg_cost - top_cost`
5. Increment Top and Pant variants by `N` (`SET_SPLIT_IN`) and recalculate their Weighted Average Costs.

### 5.4 Payment Timing: Walk-in vs. COD vs. Deposit/Credit
* **Walk-in Paid Sale:** Stock deducted immediately; `sale_payments` recorded immediately; `payment_ledgers` receives an `In` row immediately.
* **Online COD Order:**
  * On creation (`delivery_status = PENDING/SHIPPED`, `payment_status = UNPAID`): Stock is deducted immediately to reserve inventory, **no entry is posted to `payment_ledgers` yet**.
  * On courier settlement ("Mark Paid"): Insert `sale_payments` (`COD_SETTLEMENT`), set `payment_status = PAID`, and post `In` to `payment_ledgers` on the settlement date.
  * On failed delivery ("Returned by Courier"): Set `delivery_status = CANCELLED_RETURNED`, restore `branch_stocks` (`RETURN_IN`), and zero out revenue/profit.
* **Deposit / Credit Sales:** Only the actual received cash/wallet amount creates a `sale_payments` row and posts to `payment_ledgers`. Remaining `balance_due` stays open under Receivables until settled.

### 5.5 Exchanges & Cash Refunds
* **Exchange:** Restores returned variant (`+pcs`, `EXCHANGE_IN`), deducts replacement variant (`-pcs`, `EXCHANGE_OUT`). If prices differ, posts either an inflow (`SALE_PAYMENT`) or outflow (`SALE_REFUND`) to `payment_ledgers` for the difference.
* **Refund:** Restores returned variant (`+pcs`, `RETURN_IN`), adjusts sale profit, and posts an `Out` row (`SALE_REFUND`) to `payment_ledgers`.

### 5.6 Internal Wallet Transfers
Moving money between store accounts (e.g., withdrawing `KBZPay` to physical `Cash`) creates **paired rows** in `payment_ledgers` within one transaction:
* Row 1: `account = KBZPAY`, `out_amount = X`, `source_type = TRANSFER_OUT`
* Row 2: `account = CASH`, `in_amount = X`, `source_type = TRANSFER_IN`
Both are excluded from `EXPENSE` and `REVENUE` totals during Monthly/Annual Closing.

### 5.7 Period Closing & Locking
1. Before closing a month, the system verifies no `OPEN` prior month exists and presents a Reconciliation Screen comparing system `running_balance` for `KBZPAY`, `AYAPAY`, and `CASH` against actual balances.
2. On confirm, the system snapshots `opening_stock_value`, `closing_stock_value`, `total_sales`, `total_cogs`, `gross_profit`, `total_expenses` (excluding `is_owner_drawing = true` from operating expenses, shown separately as Owner Drawings), and `net_profit`, then sets `status = LOCKED`.
3. **Lock Guard Middleware:** Any create/update/delete action targeting a `sale_date`, `entry_date`, or `po_date` inside a `LOCKED` period is blocked with a clear error message.

---

## 6. Security & Role-Based Access Control (RBAC)
1. **Authentication:** Supabase Auth JWT verified server-side on every request via middleware (`middleware.ts`) and inside every Server Action.
2. **DTO Projection Rule:** Every Server Action/Query returning products, stock, or sales MUST check `session.user.role`:
   * If `role === 'STAFF'`: omit `default_cost`, `avg_unit_cost`, `cost_snapshot`, `total_cost`, `line_profit`, `net_profit`, and stock valuation (`T.Amt`) from the Prisma `select` clause entirely.
3. **Route Protection:** Routes under `/owner/*` (Ledgers, Expenses, Suppliers, Closings, Reports, Staff Management) return HTTP `403 Forbidden` / redirect to `/pos` for `STAFF` users.
4. **Database RLS:** Supabase Row Level Security policies enforce `OWNER`-only read/write access on `payment_ledgers`, `expense_categories`, `suppliers`, `purchase_orders`, `supplier_payments`, and `accounting_periods`.

---

## 7. Recommended Project Directory Structure (Next.js App Router)

```text
geton-fashion-store/
├── docs/
│   ├── overview.md
│   └── architecture.md
├── prisma/
│   ├── schema.prisma
│   └── seed.ts                 # Seeds Main Store, Categories, 41 Products, Default Colors
├── messages/
│   ├── en.json                 # English UI strings
│   └── mm.json                 # Myanmar Unicode UI strings
├── src/
│   ├── app/
│   │   ├── (auth)/login/
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx      # Responsive sidebar/bottom-nav + Role-aware menu + EN/MM switch
│   │   │   ├── pos/            # Walk-in POS + Split Set modal + 80mm receipt print
│   │   │   ├── orders/         # Online COD orders, Credit/Deposits, Returns/Exchanges
│   │   │   ├── stock/          # Stock table (Cost/T.Amt hidden from Staff)
│   │   │   └── owner/          # Owner-only routes (Protected by Role Guard)
│   │   │       ├── dashboard/  # KPI cards & charts
│   │   │       ├── ledger/     # KBZPay, AYA Pay & Cash unified ledger + Transfers
│   │   │       ├── expenses/   # Shop operating expenses & owner drawings
│   │   │       ├── suppliers/  # Suppliers, Restock POs & Payables
│   │   │       ├── closing/    # Monthly & Annual Closing + Period Lock
│   │   │       ├── reports/    # Annual Sales, Size/Color demand, Dead Stock
│   │   │       └── settings/   # Products, Colors, Staff accounts, Branches
│   ├── actions/                # Server Actions (Zod-validated + prisma.$transaction)
│   │   ├── sales.actions.ts
│   │   ├── stock.actions.ts
│   │   ├── ledger.actions.ts
│   │   ├── supplier.actions.ts
│   │   └── closing.actions.ts
│   ├── lib/
│   │   ├── auth.ts             # Session + requireOwner() / requireStaff() guards
│   │   ├── prisma.ts           # Singleton Prisma client
│   │   ├── item-code.ts        # Auto ItemCode generator utility
│   │   ├── accounting.ts       # WAC, profit, running balance & period lock guards
│   │   └── formatters.ts       # MMK currency & Myanmar date formatters
│   └── components/
│       ├── ui/                 # shadcn/ui primitives
│       ├── pos/                # Cart, Variant selector, Payment split, Receipt80mm
│       └── shared/             # LanguageToggle, SearchInput (EN/MM + Barcode-ready)
```

---

## 8. Future-Proofing & Hardware Hooks
* **80mm Thermal Receipt Print:** Dedicated `@media print` stylesheet formatting invoices to `80mm` width with clean monospace alignment, store header, bilingual item lines, payment method, and balance due.
* **Barcode Scanner Readiness:** POS search input listens for rapid keystroke bursts ending in `Enter` (standard USB/Bluetooth HID scanner behavior) and matches `product_variants.item_code` directly to add 1 piece to the cart automatically.
* **Multi-Branch Scaling:** Adding a second branch only requires inserting a row into `branches`, assigning staff to that `branch_id`, and toggling a Branch Selector dropdown on Owner dashboards and reports.

## 9. Audit Logging
Every authenticated or business mutation that changes store state appends an immutable row to `audit_logs`. Each event stores the branch, actor snapshot, action, entity, concise summary, optional JSON metadata, and timestamp. `logSystemEvent()` accepts the Prisma client or transaction client so audit rows commit atomically with the mutation. Owner-only `/owner/logs` provides filtered desktop and mobile access; staff never receive audit rows. Future COD, returns, ledgers, expenses, suppliers, and closing actions must call `logSystemEvent()` inside their transaction.