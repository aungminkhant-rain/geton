# Get On Fashion Store — Sales & Inventory Management System Overview

## 1. Project Vision & Background
**Get On Fashion Store** currently manages daily retail operations using traditional paper ledgers:
1. **Sales Book:** `Date`, `Item`, `Pcs`, `Amount`, `Total Amount`, `Cost`, `Profit`, `Payment Type`
2. **Online Payment Book (KBZPay & AYA Pay):** `Date`, `Subject`, `In`, `Out`, `Total`
3. **Stock Sheet:** `ItemCode`, `Item`, `Pcs`, `Amt`, `T.Amt`

This project transitions the store into a modern, **online-only, responsive web application (Desktop + Mobile)** built around a **Single-Entry, Multi-Ledger** model. Recording a single transaction automatically updates inventory counts, computes real-time profit, tracks online/COD deliveries, and posts to the respective payment ledgers (`KBZPay`, `AYAPay`, `Cash`) without duplicate manual entry.

---

## 2. Core Objectives & Operating Constraints
* **Device Support:** Responsive web app (PWA-enabled) usable seamlessly on counter laptops/desktops and mobile phones.
* **Connectivity:** Online-only cloud architecture for real-time synchronization between the shop counter and the owner's mobile device.
* **Bilingual Interface:** Full **English and Myanmar (Unicode)** UI toggle, plus bilingual product naming (`name_en`, `name_mm`) and search.
* **Role-Based Privacy:** Strict separation between `OWNER` and `STAFF` access. Cost, profit, total inventory valuation, wallet/cash balances, expenses, supplier debts, and financial closings are exclusively accessible to the Owner.
* **Future-Ready Foundation:** Designed from Day 1 with multi-branch data scoping (`branch_id`), Code128-compatible auto-generated `ItemCode`s for future barcode scanners, and 80mm thermal receipt print layouts.

---

## 3. User Roles & Permission Matrix

| Capability / Module | Owner (`OWNER`) | Sales Staff (`STAFF`) |
| :--- | :---: | :---: |
| Create Walk-in POS Sales (Discount / Markup) | Yes | Yes |
| Create & Update Online / COD Orders | Yes | Yes |
| Record Deposits & Credit Sales | Yes | Yes |
| Split Coat One-Sets (Top / Pant) | Yes | Yes |
| Process Size/Item Exchanges & Refunds | Yes | Configurable (Default: Yes with audit log) |
| View Product Stock Quantities (`Pcs`) | Yes | Yes |
| View `Cost`, `Profit`, & Stock Valuation (`T.Amt`) | Yes | **No (Server-Blocked)** |
| Manage Products, Pricing & Restocks | Yes | **No** |
| View/Edit KBZPay, AYA Pay & Cash Ledgers | Yes | **No (Server-Blocked)** |
| Record Shop Expenses & Internal Transfers | Yes | **No (Server-Blocked)** |
| Manage Suppliers & Unpaid Supplier Balances | Yes | **No (Server-Blocked)** |
| Monthly Closing, Annual Closing & Reports | Yes | **No (Server-Blocked)** |
| Manage Staff Accounts & Branches | Yes | **No** |

---

## 4. Product Catalog, Categories & Size Matrix
All store inventory follows a **Product → Color → Size** variant hierarchy. Colors are tracked per product variant (the exact master color list will be seeded once finalized by the store owner, with a `STD` / Standard fallback for single-color or uncolored items).

| Category | Code | Size Template | Store Items (41 Initial Products) |
| :--- | :---: | :--- | :--- |
| **Pants** | `PNT` | `29, 30, 32, 34, 36, 38, 40` | Arrow style pant, Armani style pant, Get on Style pant, Chino pant, ဒဲ့ပွ style pant, Boss Chino pant |
| **Coats & Suits** | `COT` | `29, 30, 32, 34, 36, 38` | Bla Zer coat အပေါ်ပိုင်း, Armani coat အပေါ်ပိုင်း, Armani coat one set*, Geton coat one set*, Arrow coat one set*, Pierre Cardin coat one set*, Double breast ကြောင်ခြစ် one set*, Double breast အရိပ် one set* |
| **Baby / Kids Coats** | `KCT` | `48, 50, 52, 54, 56, 58, 60` | ခလေး coat 3pcs |
| **Outerwear** | `OUT` | `M, L, XL, 2XL, 3XL` *(Sweater: `FS`)* | Zip coat, LV ဂျာကင် *(confirm sizes)*, စွယ်တာ လည်ထောင် (`FS`) |
| **Shirts** | `SHT` | `M, L, XL, 2XL, 3XL` *(ZARA: `L, XL, 2XL`)* | Shirt ဆွဲသား လက်တို, Shirt ဆွဲသား လက်ရှည်, Shirt ချီသား, Shirt ဆွဲသား ကနုတ်, Armani shirt အရောင်စုံ, PC shirt, Armani လည်ဂတုံး, ZARA Tshirt (`L, XL, 2XL`) |
| **Sport Shirts** | `SPT` | `L, XL, 2XL, 3XL` | DG sportshirt, Burberry sportshirt, Armani sportshirt, အစင်း sportshirt, ပတ်လည်အစင်း sportshirt |
| **Vests** | `VST` | `S, M, L, XL` | Vest |
| **Shoes** | `SHO` | `40, 41, 42, 43, 44` | Shoe |
| **Accessories** | `ACC` | `FS` (Free Size) | Neck tie (ဇစ်), Neck tie (ချီတိုင်), ခါးပတ်, Shirt stay, Boy lar (ကြိုး), သံကလစ်, Coat လက်ကြယ်သီး, ခြေအိတ် |

*\*Items marked with `one set` support on-demand unbundling ("Split Set") into standalone Top and Pant variants when sold separately.*

---

## 5. Key Functional Modules

### 5.1 Stock Management & Auto `ItemCode` Engine
* Automatically generates unique, human-readable, barcode-ready codes (`[CAT]-[SEQ]-[COLOR]-[SIZE]`).
* Tracks `Pcs`, Weighted Average Cost (`Amt`), and Total Stock Valuation (`T.Amt = Pcs × Amt`).
* Logs every stock change in an immutable audit trail (`StockMovements`).

### 5.2 POS & Flexible Sales Engine
* Supports walk-in sales and online delivery orders (`COD` or prepaid) with customer name, phone, address, and delivery fee.
* **Flexible Pricing:** Default selling price is set at the product level (independent of size), and staff can adjust the final unit price upward (markup) or downward (discount) per customer at checkout.
* **Split Payments:** Supports single or mixed payments across `KBZPay`, `AYAPay`, and `Cash` on one invoice.
* **Deposits & Credit:** Tracks partial payments (`PARTIAL`) and unpaid balances (`UNPAID`) with subsequent repayment collection.
* **Set Unbundling:** One-click splitting of a Coat One-Set into separate Top and Pant inventory units before checkout.
* **Returns, Exchanges & Refunds:** Handles size/item swaps and full/partial cash or wallet refunds linked to the original invoice.

### 5.3 Supplier Purchases & Payables (Owner Only)
* Records restock purchase orders from suppliers, automatically increasing variant stock and recalculating Weighted Average Cost.
* Tracks immediate payments and unpaid supplier credit balances (`Payables`) with partial payment history.

### 5.4 Unified Payment & Cash Ledger (Owner Only)
* Consolidates `KBZPay`, `AYAPay`, and `Cash` into a unified ledger mirroring the paper Online Payment Book (`Date`, `Subject`, `In`, `Out`, `Total`).
* Auto-posts verified sales inflows and refund/supplier outflows; supports manual entries for shop operating expenses (rent, utilities, salaries, meals, owner drawings) and internal transfers (e.g., KBZPay-to-Cash withdrawals) without distorting profit calculations.

### 5.5 Monthly Closing, Annual Closing & Executive Reports (Owner Only)
* **Monthly Closing:** Wallet/cash reconciliation checklist, stock valuation snapshot, and period locking (`LOCKED`) to prevent retroactive edits.
* **Annual Closing & Reports:** 12-month revenue, COGS, gross profit, operating expenses, net profit, top/worst sellers, size/color demand analytics, dead-stock alerts, and payment channel breakdown.

---

## 6. Phased Development Roadmap
Designed for iterative implementation with an AI Coding Agent:
1. **Phase 1 — Foundation & Inventory:** Project scaffold (Next.js + Supabase + Prisma), EN/MM i18n, Auth & Role Guard, Branch seed, Categories/Colors/Products, Auto `ItemCode`, and Stock Management UI.
2. **Phase 2 — POS, Online COD & Returns:** Walk-in POS with flexible pricing and split payments, Set Unbundling, Online COD order tracking, Credit/Deposits, and Exchanges/Refunds.
3. **Phase 3 — Owner Ledgers & Suppliers:** Unified `KBZPay / AYAPay / Cash` Ledger, Expense Tracking, Internal Transfers, and Supplier Purchase Orders / Payables.
4. **Phase 4 — Period Closing, Analytics & Print:** Monthly Closing & Lock, Annual Closing, Annual Sales & Size/Color Performance Reports, Dead Stock Alerts, and 80mm Thermal Receipt Print layout.

---

## 7. Pending Inputs Before Seeding Production Data
* Final master list of **Colors** (English + Myanmar names and 3-letter codes) from the store owner.
* Confirmation of exact size range for `LV ဂျာကင်`.
* Initial opening stock counts, unit costs, default selling prices, and opening `KBZPay`, `AYAPay`, and `Cash` balances.

## 8. System Audit Trail
The application maintains an append-only `audit_logs` table for authentication and all inventory, catalog, set-split, and sales mutations. Owners can review these events at `/owner/logs` with actor, action, entity, summary, timestamp, and metadata filters. Staff cannot read audit logs. Future COD, returns, ledgers, expenses, supplier, and closing workflows must append their event through the shared transaction-safe audit helper.