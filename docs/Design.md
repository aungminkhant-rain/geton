---
version: "1.0"
name: "Get On Fashion Store Design System"
inspiredBy: "Notion Workspace Design System (Sober-Editorial Warm Neutral UI)"
targetStack: "Next.js (App Router) + Tailwind CSS + shadcn/ui + next-intl"
languages:
  - "en"
  - "my (Myanmar Unicode)"
description: >-
  A calm, high-clarity retail workspace design system tailored for Get On Fashion Store.
  Inspired by Notion's warm neutral canvas ("#ffffff", "#f6f5f4", "#e5e3df") and sober
  rectangular geometry (8px buttons/inputs, 12px cards), adapted for an online-only
  menswear POS, inventory, COD order tracker, and owner accounting system. Deep tailored
  navy ("#0a1530") anchors primary actions and executive summary cards, while refined
  pastel tints distinguish payment channels (KBZPay, AYA Pay, Cash), stock alerts, and
  order statuses without visual fatigue during all-day counter use.

colors:
  # Primary Brand & Actions (Tailored Menswear Navy)
  primary: "#0a1530"
  primary-hover: "#1a2a52"
  primary-pressed: "#070f24"
  on-primary: "#ffffff"

  # Interactive Accent & Focus
  accent: "#5645d4"
  accent-hover: "#4534b3"
  link-blue: "#0075de"
  link-blue-hover: "#005bab"

  # Warm Neutral Canvas & Surfaces (All-Day Eye Comfort)
  canvas: "#ffffff"
  surface: "#f6f5f4"
  surface-soft: "#fafaf9"
  surface-hover: "#efedea"
  hairline: "#e5e3df"
  hairline-soft: "#ede9e4"
  hairline-strong: "#c8c4be"

  # Ink / Typography Scale
  ink-deep: "#000000"
  ink: "#1a1a1a"
  charcoal: "#37352f"
  slate: "#5d5b54"
  steel: "#787671"
  stone: "#a4a097"
  muted: "#bbb8b1"
  on-dark: "#ffffff"
  on-dark-muted: "#b8c0d4"

  # Semantic Status Colors (Accounting, Stock & Orders)
  semantic-success: "#1aae39"
  semantic-success-deep: "#0e6b22"
  semantic-warning: "#dd5b00"
  semantic-warning-deep: "#793400"
  semantic-error: "#e03131"
  semantic-error-deep: "#9b1c1c"
  semantic-info: "#0075de"
  semantic-info-deep: "#004b8d"

  # Soft Pastel Tints (Status Badges, Payment Tags & Owner Callouts)
  tint-mint: "#d9f3e1"       # PAID, Money In, Profit, In Stock
  tint-peach: "#ffe8d4"      # PARTIAL, COD Pending, Low Stock
  tint-rose: "#fde0ec"       # UNPAID, Money Out, Out of Stock, Refund
  tint-sky: "#dcecfa"        # KBZPay / Shipped / Info
  tint-lavender: "#e6e0f5"   # AYA Pay / Split Set / Exchange
  tint-cream: "#f8f5e8"      # Cash / Locked Period / Owner Notice
  tint-gray: "#f0eeec"       # Inactive / Draft / Free Size

typography:
  font-sans: "Inter, 'Noto Sans Myanmar', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
  font-mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace"

  page-title:
    fontFamily: "{typography.font-sans}"
    fontSize: "24px"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "0"
  section-title:
    fontFamily: "{typography.font-sans}"
    fontSize: "18px"
    fontWeight: 600
    lineHeight: 1.40
    letterSpacing: "0"
  card-title:
    fontFamily: "{typography.font-sans}"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1.45
    letterSpacing: "0"
  kpi-figure:
    fontFamily: "{typography.font-sans}"
    fontSize: "26px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "0"
    fontVariantNumeric: "tabular-nums"
  body-md:
    fontFamily: "{typography.font-sans}"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.60
    letterSpacing: "0"
  body-sm:
    fontFamily: "{typography.font-sans}"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0"
  body-sm-medium:
    fontFamily: "{typography.font-sans}"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: 1.55
    letterSpacing: "0"
  table-header:
    fontFamily: "{typography.font-sans}"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.45
    letterSpacing: "0"
  table-cell:
    fontFamily: "{typography.font-sans}"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.50
    letterSpacing: "0"
  table-numeric:
    fontFamily: "{typography.font-sans}"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: 1.50
    letterSpacing: "0"
    fontVariantNumeric: "tabular-nums"
  item-code:
    fontFamily: "{typography.font-mono}"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.40
    letterSpacing: "0"
  caption:
    fontFamily: "{typography.font-sans}"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.45
    letterSpacing: "0"
  button-md:
    fontFamily: "{typography.font-sans}"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: "0"

rounded:
  xs: "4px"
  sm: "6px"      # Status tags, SKU code chips, compact badges
  md: "8px"      # Buttons, text inputs, selects, table containers
  lg: "12px"     # Cards, modals, POS cart panel, KPI boxes
  xl: "16px"     # Mobile bottom sheets, featured owner summary panel
  full: "9999px" # Filter pills, avatars, live status dots

spacing:
  xxs: "4px"
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "20px"
  xl: "24px"
  xxl: "32px"

layout:
  sidebar-width: "240px"
  topbar-height: "56px"
  mobile-bottom-nav-height: "64px"
  max-content-width: "1440px"
  pos-cart-width-desktop: "400px"
  min-touch-target: "44px"

elevation:
  card: "none" # Rely on 1px hairline borders, not drop shadows
  popover: "0 8px 24px rgba(15, 15, 15, 0.10)"
  modal: "0 20px 44px -8px rgba(15, 15, 15, 0.18)"
  sticky-bar: "0 -2px 10px rgba(15, 15, 15, 0.05)"

motion:
  fast: "150ms ease"
  default: "200ms ease"

components:
  # Buttons (Consistent 8px rectangular geometry)
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button-md}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
    minHeight: "40px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.on-primary}"
  button-primary-disabled:
    backgroundColor: "{colors.hairline}"
    textColor: "{colors.muted}"
  button-secondary:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.button-md}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
    minHeight: "40px"
    border: "1px solid {colors.hairline-strong}"
  button-secondary-hover:
    backgroundColor: "{colors.surface}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.charcoal}"
    typography: "{typography.button-md}"
    rounded: "{rounded.sm}"
    padding: "8px 12px"
  button-danger:
    backgroundColor: "{colors.semantic-error}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button-md}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
    minHeight: "40px"

  # Inputs & Barcode Search
  text-input:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: "10px 12px"
    height: "44px"
    border: "1px solid {colors.hairline-strong}"
  text-input-focused:
    border: "2px solid {colors.accent}"
    backgroundColor: "{colors.canvas}"
  text-input-error:
    border: "1.5px solid {colors.semantic-error}"
    backgroundColor: "#fff8f8"
  search-input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
    height: "44px"
    border: "1px solid {colors.hairline}"

  # Navigation & Filtering
  sidebar-shell:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.charcoal}"
    border: "0 1px 0 0 solid {colors.hairline}"
    width: "{layout.sidebar-width}"
  sidebar-item-active:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.primary}"
    border: "1px solid {colors.hairline}"
    rounded: "{rounded.md}"
  mobile-bottom-nav:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.steel}"
    border: "1px 0 0 0 solid {colors.hairline}"
    height: "{layout.mobile-bottom-nav-height}"
  pill-filter:
    backgroundColor: "transparent"
    textColor: "{colors.slate}"
    typography: "{typography.body-sm-medium}"
    rounded: "{rounded.full}"
    padding: "6px 14px"
    border: "1px solid {colors.hairline}"
  pill-filter-active:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.full}"
    border: "1px solid {colors.primary}"
  segmented-tab:
    backgroundColor: "transparent"
    textColor: "{colors.steel}"
    typography: "{typography.body-sm-medium}"
    padding: "10px 14px"
    borderBottom: "2px solid transparent"
  segmented-tab-active:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    borderBottom: "2px solid {colors.primary}"

  # Cards & Panels
  card-base:
    backgroundColor: "{colors.canvas}"
    rounded: "{rounded.lg}"
    padding: "{spacing.lg}"
    border: "1px solid {colors.hairline}"
  card-kpi:
    backgroundColor: "{colors.canvas}"
    rounded: "{rounded.lg}"
    padding: "{spacing.md} {spacing.lg}"
    border: "1px solid {colors.hairline}"
  card-kpi-owner-highlight:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-dark}"
    rounded: "{rounded.lg}"
    padding: "{spacing.lg}"
  pos-cart-panel:
    backgroundColor: "{colors.surface-soft}"
    rounded: "{rounded.lg}"
    padding: "{spacing.md}"
    border: "1px solid {colors.hairline}"

  # Data Tables (Stock, Sales Book, Payment Ledger)
  data-table-container:
    backgroundColor: "{colors.canvas}"
    rounded: "{rounded.md}"
    border: "1px solid {colors.hairline}"
  data-table-header:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.slate}"
    typography: "{typography.table-header}"
    padding: "10px 14px"
    borderBottom: "1px solid {colors.hairline}"
  data-table-row:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.table-cell}"
    padding: "12px 14px"
    borderBottom: "1px solid {colors.hairline-soft}"
  data-table-row-hover:
    backgroundColor: "{colors.surface-soft}"

  # Status, Payment & SKU Badges
  badge-sku:
    backgroundColor: "{colors.tint-gray}"
    textColor: "{colors.charcoal}"
    typography: "{typography.item-code}"
    rounded: "{rounded.sm}"
    padding: "2px 8px"
  badge-paid:
    backgroundColor: "{colors.tint-mint}"
    textColor: "{colors.semantic-success-deep}"
    typography: "{typography.caption}"
    rounded: "{rounded.sm}"
    padding: "2px 8px"
  badge-partial-cod:
    backgroundColor: "{colors.tint-peach}"
    textColor: "{colors.semantic-warning-deep}"
    typography: "{typography.caption}"
    rounded: "{rounded.sm}"
    padding: "2px 8px"
  badge-unpaid-error:
    backgroundColor: "{colors.tint-rose}"
    textColor: "{colors.semantic-error-deep}"
    typography: "{typography.caption}"
    rounded: "{rounded.sm}"
    padding: "2px 8px"
  badge-kbzpay:
    backgroundColor: "{colors.tint-sky}"
    textColor: "{colors.semantic-info-deep}"
    typography: "{typography.caption}"
    rounded: "{rounded.sm}"
    padding: "2px 8px"
  badge-ayapay:
    backgroundColor: "{colors.tint-lavender}"
    textColor: "#391c57"
    typography: "{typography.caption}"
    rounded: "{rounded.sm}"
    padding: "2px 8px"
  badge-cash:
    backgroundColor: "{colors.tint-cream}"
    textColor: "#523410"
    typography: "{typography.caption}"
    rounded: "{rounded.sm}"
    padding: "2px 8px"
  badge-locked-period:
    backgroundColor: "{colors.tint-cream}"
    textColor: "{colors.charcoal}"
    typography: "{typography.caption}"
    rounded: "{rounded.sm}"
    padding: "2px 8px"
    border: "1px solid {colors.hairline-strong}"
---

## 1. Visual Philosophy

**Get On Fashion Store** is a working retail & accounting tool used at the sales counter for 10+ hours a day and checked on mobile by the store owner. Inspired by Notion's calm workspace architecture, the interface follows four visual principles:

1. **Warm Neutral Clarity:** Avoid harsh pure-black-on-pure-white glare. Pair crisp `#ffffff` data containers against a warm `#f6f5f4` sidebar/header chrome and `#e5e3df` hairline borders so numbers and Burmese text stay effortless to scan.
2. **Tailored Menswear Authority:** Replace playful SaaS purples with Deep Tailored Navy (`#0a1530`) for primary checkout buttons and Owner executive KPI cards, reflecting a sharp suit-and-menswear store identity.
3. **Sober Rectangular Geometry:** Every button and input uses `8px` corners (`rounded.md`); cards and modals use `12px` (`rounded.lg`); status tags use `6px` (`rounded.sm`). Only filter chips (`9999px`) are pill-shaped.
4. **Meaningful Color Restraint:** Pastel tints are strictly semantic—never decorative. A staff member or owner should instantly distinguish `PAID` (mint), `COD / PARTIAL` (peach), `UNPAID / REFUND` (rose), `KBZPay` (sky), `AYA Pay` (lavender), and `Cash` (cream) at a glance.

---

## 2. Typography & Myanmar Unicode Rules (CRITICAL)

Bilingual English + Burmese retail apps fail when Latin-only typographic tricks are applied to Myanmar script. Follow these rules strictly across every component:

* **Font Stack:** Load `Inter` and `Noto Sans Myanmar` via `next/font/google` and bind both to the root `--font-sans` CSS variable so mixed strings like `"Armani coat အပေါ်ပိုင်း"` render with balanced baseline alignment.
* **Weight Floor (`400` Minimum):** Never use font weight `300` (Light). Use `400` for body/table cells, `500` for buttons/active labels/numbers, and `600` for headings and KPI totals.
* **Zero Letter-Spacing (`letter-spacing: 0`):** **NEVER** apply positive or negative `letter-spacing` (`tracking-tight`, `tracking-wide`) to body text, buttons, table headers, or labels that can display Burmese text. Letter-spacing breaks Myanmar stacked consonants (ပါဌ်ဆင့်) and vowel signs.
* **Generous Line-Height (`1.50`–`1.65`):** Myanmar script has tall ascenders and deep descenders. Always keep `leading-relaxed` (`1.55–1.60`) on text containers and buttons to prevent vertical clipping.
* **Tabular Numbers for All Money & Stock:** Apply `tabular-nums` (`font-variant-numeric: tabular-nums`) and **right-alignment (`text-right`)** to every MMK amount (`Amount`, `Total Amount`, `Cost`, `Profit`, `In`, `Out`, `Total`), `Pcs`, and `T.Amt` column.
* **Monospace for Codes:** Render every `ItemCode` (e.g., `SHT-005-WHT-L`) and `Invoice No` (e.g., `INV-202611-0001`) in `{typography.font-mono}` inside `{components.badge-sku}`.

---

## 3. Responsive App Shell (Desktop Counter + Mobile Owner)

### Desktop (`>= 1024px` — Counter Laptop)
* **Left Sidebar (`240px`, `#f6f5f4`):** Store brand header (`Get On Fashion Store`), active branch indicator (`Main Store`), role-filtered navigation links, and bottom user card.
  * **Visible to `STAFF` & `OWNER`:** POS Sales (`/pos`), Online & COD Orders (`/orders`), Stock (`/stock`).
  * **Visible ONLY to `OWNER`:** separated by a subtle `"Owner"` divider—Dashboard (`/owner/dashboard`), Payment Ledger (`/owner/ledger`), Expenses (`/owner/expenses`), Suppliers (`/owner/suppliers`), Monthly/Annual Closing (`/owner/closing`), Reports (`/owner/reports`), Settings (`/owner/settings`).
* **Top Utility Bar (`56px`, `#ffffff` with bottom hairline):** Current page title, quick `EN / မြန်မာ` toggle button, and role badge (`Owner` in `#0a1530`, `Staff` in `#f0eeec`).

### Mobile (`< 1024px` — Owner & Floor Staff Phones)
* **Top Header (`56px`):** Compact title, `EN / မြန်မာ` switcher, and slide-over menu drawer trigger.
* **Sticky Bottom Navigation (`64px`, `#ffffff`):** 4–5 primary tabs with `>= 44px` tap targets:
  * For `STAFF`: `POS`, `Orders`, `Stock`, `More`
  * For `OWNER`: `Dashboard`, `POS`, `Ledger`, `Stock`, `More` (opens Drawer for Orders, Expenses, Suppliers, Closing, Reports, Settings).
* **Tables on Mobile:** Below `768px`, dense accounting tables automatically switch to **stacked ledger cards** (top row: Item/Subject + Status badge; bottom row: Date/Meta on left + bold `tabular-nums` MMK total on right) so users never struggle with awkward horizontal scrolling.

---

## 4. Core Screen Blueprints

### 4.1 POS Screen (`/pos`)
* **Desktop Layout:** 2-column split.
  * **Left (Fluid):** Full-width barcode-ready Search Bar (`44px`, auto-focused, searches `name_en`, `name_mm`, and `item_code`), horizontal scrollable Category Pill Filters (`All`, `Pants`, `Coats`, `Shirts`, `Sport Shirts`, `Shoes`, `Accessories`), and clean Product Grid cards showing Product Name (bilingual), Default Price, and available variant summary. Clicking a product opens a compact **Color × Size Picker Modal** showing exact `Pcs` per size (disabled if `0`, peach badge if `<= 2`) and a **"Split 1 Set"** action button for `is_set = true` coats.
  * **Right (`400px` sticky `#fafaf9` Cart Panel):** Selected line items with editable `Pcs` stepper and **editable `Actual Unit Price` input** (allowing instant discount or markup per customer), toggle between `Walk-in` and `Online / COD` (reveals customer name, phone, address, delivery fee fields), Payment Split selector (`KBZPay`, `AYAPay`, `Cash`, plus `Deposit / Credit` partial-payment support), and full-width `#0a1530` Checkout button.
* **Mobile Layout:** Single-column product search/grid with a sticky bottom bar showing `"Cart (N items) · Total MMK"` that opens the Cart & Checkout in a full-height Bottom Sheet.

### 4.2 Stock Management (`/stock`)
* Mirrors the store's Stock Sheet columns cleanly: `ItemCode`, `Item (EN/MM)`, `Color`, `Size`, `Pcs`, plus `Amt (Avg Cost)` and `T.Amt (Total Value)` **rendered ONLY when `role === 'OWNER'`**.
* Top filter bar: Search input, Category dropdown, Color filter, `"Low Stock Only"` pill filter, and Owner-only `"+ Restock / Add Product"` primary button.
* Stock count visual cue: `0 Pcs` → `{components.badge-unpaid-error}` (`Out`), `1–2 Pcs` → `{components.badge-partial-cod}` (`Low`), `>= 3 Pcs` → neutral `tabular-nums`.

### 4.3 Unified Payment Ledger (`/owner/ledger` — Owner Only)
* Top 3 Balance Summary Cards side-by-side (`KBZPay`, `AYA Pay`, `Cash`) styled with subtle channel tint badges and large `tabular-nums` current balances.
* Segmented Tabs: `All Accounts` | `KBZPay` | `AYA Pay` | `Cash`, plus action buttons: `"+ Manual Entry / Expense"` and `"Transfer Between Accounts"`.
* Ledger Table directly mirrors the paper Online Payment Book: `Date`, `Account` (badge), `Subject`, `In` (text in `#0e6b22` green), `Out` (text in `#9b1c1c` red), `Total` (bold running balance), and `Source` tag (`AUTO SALE`, `EXPENSE`, `TRANSFER`, `SUPPLIER`).

### 4.4 Monthly & Annual Closing (`/owner/closing` — Owner Only)
* Clean step-by-step reconciliation card: compares System Balance vs. Actual Phone/Drawer Balance for `KBZPay`, `AYA Pay`, and `Cash`, highlights any variance in `#e03131`, displays Opening/Closing Stock Value (`T.Amt`), Gross Profit, Operating Expenses, Owner Drawings, and Net Profit, ending with a confirmed `"Lock Period"` action.
* Locked periods display `{components.badge-locked-period}` with a lock icon and read-only styling across all historical rows.

---

## 5. 80mm Thermal Receipt Print Layout (`@media print`)

When printing a receipt from POS or Orders:
* Hide all app chrome (sidebar, topbar, buttons, shadows, backgrounds).
* Set page width to `80mm` (`@page { size: 80mm auto; margin: 4mm; }`).
* Force pure black `#000000` ink on `#ffffff` background using crisp `12px` sans/monospace text (`Noto Sans Myanmar` supported).
* Structure: Store Name (`GET ON FASHION STORE`), Branch Phone/Address, Invoice No & Date, dashed divider, itemized lines (`Item + Color/Size`, `Qty x Price`, right-aligned `Total`), Subtotal, Discount/Delivery Fee, **Grand Total**, Payment Method(s), Paid / Balance Due, and bilingual thank-you footer.

---

## 6. Do's and Don'ts for AI Coding Agents

* **Do** use `rounded-lg` (`8px`) for buttons/inputs, `rounded-xl` (`12px`) for cards/modals, and `rounded-md` (`6px`) for status badges consistently across all pages.
* **Do** right-align all numeric columns (`Pcs`, `Amount`, `Total`, `Cost`, `Profit`, `In`, `Out`, `Balance`) with `tabular-nums` and format MMK clearly (e.g., `45,000 Ks`).
* **Do** enforce `44px` minimum height on inputs and mobile action buttons for reliable counter touch and phone use.
* **Do** use Tailwind `border` (`1px solid #e5e3df`) instead of heavy drop shadows on cards and tables.
* **Don't** apply `tracking-*` (letter-spacing) or `font-light` (`300`) to any element that can display Burmese text.
* **Don't** add marketing elements (hero banners, pricing tiers, decorative sticky-note dots, oversized 60–80px headings, or 80–120px section gaps) anywhere in the app.
* **Don't** color every card with bright pastel backgrounds—keep card surfaces `#ffffff` and confine pastel tints strictly to small status badges, payment chips, and alert banners.
* **Don't** render placeholder/blurred `Cost` or `Profit` columns for `STAFF` users—omit those columns completely when the user role is `STAFF`.