# Get On Fashion Store

A bilingual (English / မြန်မာ) sales, inventory, COD order, and owner-accounting workspace for **Get On Fashion Store**. Built as an online-only, responsive PWA around a single-entry, multi-ledger model.

- **POS & counter:** barcode-first cart, hold/resume carts, cash-change helper, 80mm thermal receipt, Messenger/Viber copy.
- **Inventory:** item-code variants, coat-set splitting, stock movements, owner-only valuation.
- **Orders:** online/COD tracking, deposits, balance collection, exchanges and refunds.
- **Owner finance:** payment ledgers, transfers, expenses, purchase orders, suppliers, period closing, reports, audit logs.
- **Security:** server-side RBAC (`OWNER` vs `STAFF`), owner-only financial fields stripped in server loaders, owner-only Server Actions guarded with `assertOwner`.

The functional requirements live in `docs/Overview.md`, `docs/Architecture.md`, and `docs/Design.md`. Progress and release notes live in `docs/claude.md`.

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 15 App Router, React 19, TypeScript (strict) |
| Styling | Tailwind CSS, custom warm-neutral design tokens, Lucide icons |
| i18n | `next-intl` with `messages/en.json` + `messages/mm.json` |
| Database | PostgreSQL via Prisma 6 (Supabase Transaction Pooler) |
| Auth | Supabase Auth (`@supabase/ssr`) with Prisma user profiles |
| Validation | Zod |
| Deployment | Vercel + Supabase |

---

## Getting started

### 1. Prerequisites

- Node.js 20+
- A Supabase project (Postgres + Auth)
- npm

### 2. Install

```bash
npm install
```

`npm install` runs `prisma generate` automatically via the `postinstall` script.

### 3. Configure environment

```bash
cp .env.example .env
```

Fill in the values from your Supabase project (see the checklist below).

### 4. Set up the database

```bash
npx prisma generate
npx prisma validate
npx prisma db push      # first-time provisioning
npm run prisma:seed     # reference data (categories, colors, products, expenses)
```

For schema changes after the initial rollout, use Prisma migrations (`npm run prisma:migrate`) against `DIRECT_URL`.

Optionally apply the owner-only RLS helper SQL in `prisma/sql/owner-rls.sql`.

### 5. Run locally

```bash
npm run dev
```

Open <http://localhost:3000>. The app redirects `/` to `/en`.

---

## Environment variables

Copy `.env.example` to `.env`. Never commit `.env`.

| Variable | Scope | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Server only | Pooled Supabase Postgres URL used by Prisma at runtime. Use port `6543` with `?pgbouncer=true&connection_limit=1`. |
| `DIRECT_URL` | Server only | Direct (non-pooled) Postgres URL (port `5432`) used for migrations / `db push`. |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL. Safe to expose. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase anon/public key. Safe to expose; RLS/authorization still applies. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Trusted admin scripts only. **Never** prefix with `NEXT_PUBLIC_`. |
| `NEXT_PUBLIC_SITE_URL` | Public | Deployed base URL, used for redirects/PWA metadata. |

> The service-role key is never imported into client components or server loaders used by the UI. `NEXT_PUBLIC_*` variables are the only values shipped to the browser bundle.

---

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Production build |
| `npm run start` | Run the production build |
| `npm run lint` | Next.js lint |
| `npm run prisma:generate` | Generate the Prisma client |
| `npm run prisma:migrate` | Create/apply a development migration |
| `npm run prisma:seed` | Seed reference data |

### Release verification

```bash
npx prisma generate
npx prisma validate
npx tsc --noEmit
npm run build
```

All four must pass with zero blocking errors before deploying.

---

## Security model

- `STAFF` can access `/pos`, `/orders`, and `/stock`.
- `/owner/*` pages are protected by the owner layout (`requireOwner` + `assertOwner`); each owner-only Server Action also calls `assertOwner` as defense in depth.
- Sensitive fields (`avg_unit_cost`, `default_cost`, `cost_snapshot`, `line_profit`, `total_cost`, `net_profit`, stock valuation, ledger balances, audit logs) are omitted inside the server data loaders for `STAFF` before serialization — not hidden with CSS.
- `src/actions/sales.actions.ts` is intentionally staff-accessible; it still enforces branch scoping, stock availability, locked accounting periods, and transactional integrity.
- Security headers and `poweredByHeader: false` are configured in `next.config.ts`.

---

## Deployment (Vercel + Supabase)

### Vercel environment checklist

Set these for **Production** (and Preview/Development as needed):

- [ ] `DATABASE_URL` — pooled Supabase URL (`:6543`, `?pgbouncer=true&connection_limit=1`)
- [ ] `DIRECT_URL` — direct Supabase URL (`:5432`)
- [ ] `NEXT_PUBLIC_SUPABASE_URL`
- [ ] `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- [ ] `NEXT_PUBLIC_SITE_URL` — e.g. `https://your-app.vercel.app`
- [ ] `SUPABASE_SERVICE_ROLE_KEY` — server-only, only if admin scripts need it
- [ ] Confirm **no** `NEXT_PUBLIC_*` variable contains the service-role key

### Deploy steps

1. Create the Supabase project and copy the pooled + direct connection strings.
2. Deploy the schema in CI or locally: `npx prisma migrate deploy` (or `npx prisma db push` for first provisioning), then `npm run prisma:seed`.
3. Create the first Supabase Auth user and matching `public.users` `OWNER` row (seed or SQL).
4. Import the repository into Vercel; the build command is `npm run build` and install runs `prisma generate` via `postinstall`.
5. Add the environment variables above and deploy.
6. Register staff later from `/owner/settings` so profiles stay in sync with Auth users.

### Post-deploy verification

- [ ] Login redirects work for `/en` and `/mm`; logout clears the session.
- [ ] STAFF account cannot open `/owner/*` (redirects to `/pos`) or invoke owner actions.
- [ ] POS checkout creates one sale per click (double-click safe), prints an 80mm receipt with live branch name/address/phone and cashier name, and contains **no** cost/profit/wallet data.
- [ ] Hold Cart persists per branch in `localStorage`, resume warns on sold-out lines, and discard removes the entry.
- [ ] Cash Received computes Change Due without changing the recorded payment.
- [ ] “Copy for Messenger / Viber” works on the POS receipt and order detail.
- [ ] `/pos`, `/orders`, `/stock`, `/owner/dashboard` show no horizontal overflow at 375px; mobile drawer/bottom nav do not overlap content.
- [ ] `curl -I https://your-app.vercel.app/en/login` shows `x-content-type-options`, `x-frame-options`, `referrer-policy`, and `permissions-policy`; `x-powered-by` is absent.
- [ ] Reports print A4, receipts print 80mm, and bilingual labels switch without raw keys.
- [ ] STAFF network payloads for `/stock`, `/pos`, and `/orders` contain no `cost`/`profit`/valuation fields (check DevTools → Network).

---

## Project structure

```text
src/
  app/[locale]/            Route groups (dashboard shell, owner area, login)
  actions/                 Server Actions (sales, stock, owner finance, supplier, closing, settings, auth)
  components/              POS, orders, stock, owner, and shared UI
  lib/                     Server data loaders, auth, Prisma, accounting, i18n dictionary
  i18n/                    next-intl request config
messages/                  en.json / mm.json (must stay key-for-key in parity)
prisma/                    schema, seed, owner RLS SQL
docs/                      Product, architecture, design, and progress notes
```

---

## License

Private project for Get On Fashion Store. All rights reserved.
