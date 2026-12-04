# Get On Fashion Store — Staff & Admin User Guide

Welcome to the official operational handbook for **Get On Fashion Store** (Bilingual EN / MM POS, Inventory, COD Orders, and Owner Accounting PWA).

---

## 1. Installing on Mobile (iOS & Android PWA)

### iPhone & iPad (iOS Safari)
1. Open the Get On web app in **Safari** *(iOS requires Safari to install Home Screen PWAs)*.
2. Tap the **Share** button (square with upward arrow) on Safari's bottom bar.
3. Scroll down and tap **Add to Home Screen**.
4. Confirm the name (**Get On**) and tap **Add**.
5. Launch Get On directly from your Home Screen for a full-screen native experience with the gold Get-on Fashion icon.

### Android (Chrome / Edge)
1. Open the Get On web app in **Chrome**.
2. Tap **Install now** on the bottom banner (or tap `⋮` → **Install app**).
3. Confirm to place the app on your Home Screen and App Drawer.

---

## 2. Staff Guide

### Sign In & Navigation
- Sign in with your email and password (click the **eye icon** to preview password; press **Enter** to log in).
- Toggle between **English (`EN`)** and **Burmese (`မြန်မာ`)** anytime from the top bar.
- Use the **Refresh** button on any page to sync the latest stock or orders.
- On mobile, use the bottom navigation bar to jump between **POS**, **Orders**, **Stock**, and **Guide**.

### POS Checkout (`/pos`)
1. **Add Items:** Scan an exact `ItemCode` and press Enter, or search by English/Burmese name and tap **Add**.
2. **Coat One-Set Split (`Split 1 Set`):** Splits 1 Coat One-Set into `+1 Top` and `+1 Pant` of matching color/size automatically.
3. **Channel & Customer:**
   - **Walk-in:** Quick counter checkout. If there is an unpaid/credit balance, Customer Name & Phone are required.
   - **Online:** Enter Customer Name, Phone, Delivery Address, optional Delivery Fee, and check **COD** if payment is collected on delivery.
4. **Payments & Split Payment:** Choose **Full Cash**, **Full KBZPay**, **Full AYAPay**, or tap **+ Split payment** to combine multiple methods on one invoice.
5. **Hold & Resume Cart:** Park an in-progress cart to serve the next customer, then resume it anytime.
6. **Receipts:** Print the branded **80mm Receipt** or tap **Copy for Messenger / Viber** to send a formatted order summary in chat.

### Online & COD Orders (`/orders`)
- Track fulfillment: **Pending** → **Mark shipped** → **Mark delivered**.
- Collect COD or walk-in credit payments via **Record Payment** (automatically posts to the Payment Ledger).
- Cancel unpaid rejected orders via **Cancel order** (restores inventory).
- Process post-sale swaps or refunds via **Exchange / Refund**.

### Stock Lookup (`/stock`)
- Filter by Category, Color, Size, or Status:
  - **Green (`Safe`):** 3+ pieces in stock
  - **Amber (`Low`):** 1–2 pieces remaining
  - **Red (`Out`):** 0 pieces remaining
- Tap the **History** icon on any SKU to view stock movement logs. *(Unit costs and inventory valuation are hidden from Staff accounts.)*

---

## 3. Owner / Admin Guide

### Products, Variants & Stock (`/stock`)
- **All-in-One Product Creation:** Click **Add Product** to define the product, select its Colors & Sizes, and optionally set **Opening Stock** in a single transaction.
- **3-Mode Update Stock:**
  - **+ Add Stock (Restock):** Adds quantity and recalculates Weighted Average Cost:
    $$\text{New Avg Cost} = \frac{(\text{Old Pcs} \times \text{Old Avg Cost}) + (\text{New Pcs} \times \text{New Unit Cost})}{\text{Old Pcs} + \text{New Pcs}}$$
  - **= Set Exact:** Overwrites stock count to match a physical shelf audit.
  - **− Damaged:** Subtracts broken or lost pieces.
- **Colors Management:** Add, Edit, or Delete unused colors (`STD` default color code cannot be renamed or deleted).
- **Safe Delete:** Products and SKU variants with zero sales, purchase orders, or returns can be permanently deleted. Used items are protected—mark them **Inactive** instead.

### Suppliers & Purchase Orders (`/owner/suppliers`)
- Manage suppliers with direct **Edit** and **Delete** buttons (suppliers with existing POs are protected).
- Create **Purchase Orders** to restock multiple SKUs at once and update weighted average costs automatically.
- Record initial or subsequent partial/full payments via **Record Payment** (auto-posts to Payment Ledger).

### Payment Ledger & Shop Expenses (`/owner/ledger`, `/owner/expenses`)
- **Automatic Posting:** Sales, COD/credit collections, refunds, and supplier payments post automatically to **KBZPay**, **AYA Pay**, and **Cash**.
- **Manual Entries & Transfers:** Record manual inflows/outflows or transfer funds between accounts. Manual entries (`MANUAL`) can be edited or deleted directly—account running balances recalculate automatically.
- **Deleting Accidental Sales (Owner only):** Open any sale without returns in POS Recent Sales or Orders and click **Delete Sale** to atomically restore stock, remove Cash/KBZPay/AYA Pay ledger rows, recalculate running balances, and log `SALE_DELETED`.
- **Shop Expenses vs Owner Drawings:** Record, edit, or delete shop expenses and categories. Check **Owner Drawing** on personal withdrawal categories so they are excluded from operating expenses in P&L.

### Monthly Closing & Reports (`/owner/closing`, `/owner/reports`)
- Reconcile physical Cash, KBZPay, and AYA Pay against system balances before locking each month.
- **Profit Formula:**
  - $\text{Gross Profit} = \text{Net Sales (excl. delivery fees)} - \text{COGS}$
  - $\text{Net Profit} = \text{Gross Profit} - \text{Operating Expenses (excl. Owner Drawings)}$
- Locking a period prevents any backdated postings, edits, or deletions inside that month.
- Export **CSV** spreadsheets or print branded **A4 Statements & Reports**.

### Settings & Audit Logs (`/owner/settings`, `/owner/logs`)
- Update store name, phone, and address (synced to 80mm receipts and A4 reports).
- Create Staff accounts or deactivate accounts immediately.
- Review **System Logs** — an append-only, tamper-proof audit trail of all sales, stock updates, edits, deletions, and closings.

---

## 4. Role Permissions Matrix

| Feature / Module | Staff | Owner / Admin |
| :--- | :---: | :---: |
| POS Checkout, Split Payments & Hold Cart | Yes | Yes |
| Online / COD Orders, Shipments & Returns | Yes | Yes |
| Stock Quantities & Sell Prices | Yes | Yes |
| Unit Costs & Total Inventory Valuation | — | Yes |
| Add / Edit / Delete Products, Variants & Colors | — | Yes |
| Update Stock (Restock / Exact / Damaged) | — | Yes |
| Owner Dashboard, Payment Ledger & Expenses | — | Yes |
| Suppliers & Purchase Orders | — | Yes |
| Monthly Closing, P&L Reports, Settings & Audit Logs | — | Yes |
