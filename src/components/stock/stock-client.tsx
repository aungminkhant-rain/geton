'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  Boxes,
  CirclePlus,
  History,
  PackagePlus,
  Palette,
  Pencil,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import {
  adjustStock,
  createColor,
  createProduct,
  generateVariants,
  getMovements,
  updateProduct,
} from '@/actions/stock.actions';
import type { StockData, StockRow } from '@/lib/stock-data';

type Props = { data: StockData; locale: 'en' | 'mm' };
type Tab = 'stock' | 'products' | 'colors';

const copy = {
  en: {
    stock: 'Stock List',
    products: 'Products',
    colors: 'Colors',
    search: 'Search ItemCode, English or Burmese name',
    category: 'Category',
    color: 'Color',
    size: 'Size',
    status: 'Stock status',
    all: 'All',
    inStock: 'In Stock',
    low: 'Low Stock',
    out: 'Out of Stock',
    variants: 'Total Variants',
    pieces: 'Total Pieces',
    lowCount: 'Low-Stock Count',
    outCount: 'Out-of-Stock Count',
    valuation: 'Total Stock Valuation',
    code: 'ItemCode',
    item: 'Item (EN / MM)',
    pcs: 'Pcs',
    sell: 'Sell Price',
    cost: 'Amt',
    total: 'T.Amt',
    addProduct: 'Add Product',
    editProduct: 'Edit Product',
    generate: 'Generate Variants',
    addColor: 'Add Color',
    adjust: 'Adjust Stock',
    history: 'Movement History',
    save: 'Save',
    cancel: 'Cancel',
    nameEn: 'English name',
    nameMm: 'Burmese name',
    defaultCost: 'Default cost',
    sellPrice: 'Sell price',
    active: 'Active',
    inactive: 'Inactive',
    set: 'Coat one-set',
    splitTop: 'Split top product',
    splitPant: 'Split pant product',
    colorsChoose: 'Colors',
    sizes: 'Sizes',
    customSize: 'Custom size',
    addSize: 'Add',
    movement: 'Movement',
    quantity: 'Quantity change',
    quantityToAdd: 'Quantity to add',
    newQuantity: 'New stock quantity',
    quantityDamaged: 'Damaged quantity',
    unitCost: 'Unit cost',
    note: 'Note',
    restock: 'Restock',
    adjustment: 'Set quantity',
    damaged: 'Damaged',
    noRows: 'No stock rows match these filters.',
    confirm: 'Saved successfully.',
    ownerOnly: 'Owner-only action',
  },
  mm: {
    stock: 'စတော့စာရင်း',
    products: 'ကုန်ပစ္စည်းများ',
    colors: 'အရောင်များ',
    search: 'ItemCode၊ အင်္ဂလိပ် သို့မဟုတ် မြန်မာအမည် ရှာရန်',
    category: 'အမျိုးအစား',
    color: 'အရောင်',
    size: 'အရွယ်',
    status: 'စတော့အခြေအနေ',
    all: 'အားလုံး',
    inStock: 'ရှိနေသည်',
    low: 'နည်းနေသည်',
    out: 'ကုန်နေသည်',
    variants: 'မျိုးကွဲစုစုပေါင်း',
    pieces: 'အရေအတွက်စုစုပေါင်း',
    lowCount: 'စတော့နည်း',
    outCount: 'စတော့ကုန်',
    valuation: 'စတော့တန်ဖိုးစုစုပေါင်း',
    code: 'ItemCode',
    item: 'ကုန်ပစ္စည်း (အင်္ဂလိပ် / မြန်မာ)',
    pcs: 'အရေအတွက်',
    sell: 'ရောင်းဈေး',
    cost: 'ပျမ်းမျှကုန်ကျစရိတ်',
    total: 'စုစုပေါင်းတန်ဖိုး',
    addProduct: 'ကုန်ပစ္စည်းထည့်ရန်',
    editProduct: 'ကုန်ပစ္စည်းပြင်ရန်',
    generate: 'မျိုးကွဲဖန်တီးရန်',
    addColor: 'အရောင်ထည့်ရန်',
    adjust: 'စတော့ပြင်ရန်',
    history: 'လှုပ်ရှားမှုမှတ်တမ်း',
    save: 'သိမ်းမည်',
    cancel: 'မလုပ်တော့ပါ',
    nameEn: 'အင်္ဂလိပ်အမည်',
    nameMm: 'မြန်မာအမည်',
    defaultCost: 'မူလကုန်ကျစရိတ်',
    sellPrice: 'ရောင်းဈေး',
    active: 'အသုံးပြုနေသည်',
    inactive: 'ပိတ်ထားသည်',
    set: 'ကုတ်ဝမ်းဆက်',
    splitTop: 'ခွဲမည့် အပေါ်ပိုင်း',
    splitPant: 'ခွဲမည့် ဘောင်းဘီ',
    colorsChoose: 'အရောင်များ',
    sizes: 'အရွယ်များ',
    customSize: 'စိတ်ကြိုက်အရွယ်',
    addSize: 'ထည့်မည်',
    movement: 'လှုပ်ရှားမှု',
    quantity: 'အရေအတွက်ပြောင်းလဲမှု',
    quantityToAdd: 'ထည့်မည့်အရေအတွက်',
    newQuantity: 'စတော့အရေအတွက် အသစ်',
    quantityDamaged: 'ပျက်စီးအရေအတွက်',
    unitCost: 'တစ်ခုကုန်ကျစရိတ်',
    note: 'မှတ်ချက်',
    restock: 'စတော့ဖြည့်',
    adjustment: 'အရေအတွက်သတ်မှတ်',
    damaged: 'ပျက်စီး',
    noRows: 'ဤစစ်ထုတ်မှုနှင့် ကိုက်ညီသော စတော့မရှိပါ။',
    confirm: 'အောင်မြင်စွာသိမ်းဆည်းပြီးပါပြီ။',
    ownerOnly: 'ပိုင်ရှင်အတွက်သာ',
  },
} as const;

function money(value: string): string {
  const number = Number(value);
  if (!Number.isFinite(number)) return '0 Ks';
  return `${number.toLocaleString('en-US', { maximumFractionDigits: 2 })} Ks`;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-medium leading-relaxed">
      {label}
      <span className="mt-1 block">{children}</span>
    </label>
  );
}

function Input({
  className = '',
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 text-sm outline-none focus:border-accent focus:ring-1 focus:ring-accent ${className}`}
    />
  );
}

function Select({
  className = '',
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={`h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 text-sm outline-none focus:border-accent focus:ring-1 focus:ring-accent disabled:bg-surface disabled:text-steel ${className}`}
    />
  );
}

export function StockClient({ data, locale }: Props) {
  const router = useRouter();
  const t = copy[locale];
  const [tab, setTab] = useState<Tab>('stock');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [color, setColor] = useState('');
  const [size, setSize] = useState('');
  const [status, setStatus] = useState('ALL');
  const [modal, setModal] = useState<
    'product' | 'variant' | 'color' | 'adjust' | 'history' | null
  >(null);
  const [selected, setSelected] = useState<StockRow | null>(null);
  const [editingProduct, setEditingProduct] = useState<
    StockData['products'][number] | null
  >(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();
  const lock = useRef(false);

  const rows = useMemo(
    () =>
      data.rows.filter((row) => {
        const q = query.toLowerCase();
        const matchesQuery =
          !q ||
          [row.itemCode, row.nameEn, row.nameMm].some((value) =>
            value.toLowerCase().includes(q),
          );
        const matchesStatus =
          status === 'ALL' ||
          (status === 'IN' && row.currentPcs > 0) ||
          (status === 'LOW' && row.currentPcs > 0 && row.currentPcs <= 2) ||
          (status === 'OUT' && row.currentPcs === 0);
        return (
          matchesQuery &&
          (!category || row.categoryCode === category) &&
          (!color || row.colorCode === color) &&
          (!size || row.size === size) &&
          matchesStatus
        );
      }),
    [data.rows, query, category, color, size, status],
  );

  const run = (operation: Promise<unknown>, success = t.confirm) => {
    if (lock.current) return;
    lock.current = true;
    startTransition(() => {
      setError('');
      setMessage('');
      operation
        .then(() => {
          setMessage(success);
          setModal(null);
          router.refresh();
        })
        .catch((reason: unknown) =>
          setError(reason instanceof Error ? reason.message : 'Unable to save'),
        )
        .finally(() => {
          lock.current = false;
        });
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-steel">
            {locale === 'en' ? 'Catalog & inventory' : 'ကုန်ပစ္စည်းနှင့် စတော့'}
          </p>
          <h1 className="mt-1 text-2xl font-semibold leading-relaxed text-primary">
            {t.stock}
          </h1>
        </div>
        {data.role === 'OWNER' && (
          <button
            type="button"
            onClick={() => {
              setEditingProduct(null);
              setModal('product');
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover"
          >
            <CirclePlus size={17} />
            {t.addProduct}
          </button>
        )}
      </div>

      <div className="flex gap-1 border-b border-hairline">
        <button
          type="button"
          onClick={() => setTab('stock')}
          className={`min-h-11 border-b-2 px-3 text-sm font-medium ${
            tab === 'stock'
              ? 'border-primary text-primary'
              : 'border-transparent text-steel'
          }`}
        >
          <Boxes className="mr-2 inline" size={16} />
          {t.stock}
        </button>
        <button
          type="button"
          onClick={() => setTab('products')}
          className={`min-h-11 border-b-2 px-3 text-sm font-medium ${
            tab === 'products'
              ? 'border-primary text-primary'
              : 'border-transparent text-steel'
          }`}
        >
          <PackagePlus className="mr-2 inline" size={16} />
          {t.products}
        </button>
        <button
          type="button"
          onClick={() => setTab('colors')}
          className={`min-h-11 border-b-2 px-3 text-sm font-medium ${
            tab === 'colors'
              ? 'border-primary text-primary'
              : 'border-transparent text-steel'
          }`}
        >
          <Palette className="mr-2 inline" size={16} />
          {t.colors}
        </button>
      </div>

      {message && (
        <p className="rounded-md bg-tint-mint px-3 py-2 text-sm text-[#0e6b22]">
          {message}
        </p>
      )}
      {error && (
        <p className="rounded-md bg-tint-rose px-3 py-2 text-sm text-error">
          {error}
        </p>
      )}

      {tab === 'stock' ? (
        <StockList
          data={data}
          rows={rows}
          locale={locale}
          query={query}
          setQuery={setQuery}
          category={category}
          setCategory={setCategory}
          color={color}
          setColor={setColor}
          size={size}
          setSize={setSize}
          status={status}
          setStatus={setStatus}
          onAdjust={(row) => {
            setSelected(row);
            setModal('adjust');
          }}
          onHistory={(row) => {
            setSelected(row);
            setModal('history');
          }}
        />
      ) : tab === 'products' ? (
        <Products
          data={data}
          locale={locale}
          onEdit={(product) => {
            setEditingProduct(product);
            setModal('product');
          }}
          onGenerate={(product) => {
            setEditingProduct(product);
            setModal('variant');
          }}
        />
      ) : (
        <Colors
          data={data}
          locale={locale}
          onAdd={() => setModal('color')}
        />
      )}

      {modal === 'product' && (
        <ProductModal
          data={data}
          locale={locale}
          product={editingProduct}
          pending={pending}
          onClose={() => setModal(null)}
          onSave={(input) =>
            run(
              editingProduct
                ? updateProduct(editingProduct.id, input)
                : createProduct(input),
            )
          }
        />
      )}
      {modal === 'variant' && editingProduct && (
        <VariantModal
          data={data}
          locale={locale}
          product={editingProduct}
          pending={pending}
          onClose={() => setModal(null)}
          onSave={(input) => run(generateVariants(input))}
        />
      )}
      {modal === 'color' && (
        <ColorModal
          locale={locale}
          pending={pending}
          onClose={() => setModal(null)}
          onSave={(input) => run(createColor(input))}
        />
      )}
      {modal === 'adjust' && selected && (
        <AdjustModal
          locale={locale}
          row={selected}
          pending={pending}
          onClose={() => setModal(null)}
          onSave={(input) => run(adjustStock(input))}
        />
      )}
      {modal === 'history' && selected && (
        <HistoryModal
          locale={locale}
          row={selected}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}

function Summary({ data, locale }: { data: StockData; locale: 'en' | 'mm' }) {
  const t = copy[locale];
  const cards = [
    [t.variants, data.summary.totalVariants.toLocaleString()],
    [t.pieces, data.summary.totalPieces.toLocaleString()],
    [t.lowCount, data.summary.lowStock.toLocaleString()],
    [t.outCount, data.summary.outOfStock.toLocaleString()],
  ];
  return (
    <div
      className={`grid grid-cols-2 gap-3 ${
        data.role === 'OWNER' ? 'lg:grid-cols-5' : 'lg:grid-cols-4'
      }`}
    >
      {cards.map(([label, value]) => (
        <div key={label} className="rounded-lg border border-hairline bg-canvas p-4">
          <p className="text-xs leading-relaxed text-steel">{label}</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-primary">
            {value}
          </p>
        </div>
      ))}
      {data.role === 'OWNER' && (
        <div className="col-span-2 rounded-lg bg-primary p-4 text-white lg:col-span-1">
          <p className="text-xs leading-relaxed text-white/70">{t.valuation}</p>
          <p className="mt-1 text-xl font-semibold tabular-nums">
            {money(data.summary.totalValue ?? '0')}
          </p>
        </div>
      )}
    </div>
  );
}

type StockListProps = {
  data: StockData;
  rows: StockRow[];
  locale: 'en' | 'mm';
  query: string;
  setQuery: (v: string) => void;
  category: string;
  setCategory: (v: string) => void;
  color: string;
  setColor: (v: string) => void;
  size: string;
  setSize: (v: string) => void;
  status: string;
  setStatus: (v: string) => void;
  onAdjust: (row: StockRow) => void;
  onHistory: (row: StockRow) => void;
};

function StockList({
  data,
  rows,
  locale,
  query,
  setQuery,
  category,
  setCategory,
  color,
  setColor,
  size,
  setSize,
  status,
  setStatus,
  onAdjust,
  onHistory,
}: StockListProps) {
  const t = copy[locale];
  const sizes = Array.from(new Set(data.rows.map((row) => row.size))).sort();
  return (
    <>
      <Summary data={data} locale={locale} />
      <div className="rounded-lg border border-hairline bg-canvas p-3">
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-6">
          <div className="relative xl:col-span-2">
            <Search
              className="pointer-events-none absolute left-3 top-3 text-steel"
              size={18}
            />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t.search}
              className="pl-10"
            />
          </div>
          <Select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="">{t.category}</option>
            {data.categories.map((item) => (
              <option key={item.code} value={item.code}>
                {locale === 'en' ? item.nameEn : item.nameMm}
              </option>
            ))}
          </Select>
          <Select
            value={color}
            onChange={(event) => setColor(event.target.value)}
          >
            <option value="">{t.color}</option>
            {data.colors.map((item) => (
              <option key={item.code} value={item.code}>
                {item.code} · {locale === 'en' ? item.nameEn : item.nameMm}
              </option>
            ))}
          </Select>
          <Select
            value={size}
            onChange={(event) => setSize(event.target.value)}
          >
            <option value="">{t.size}</option>
            {sizes.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>
          <Select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="ALL">{t.all}</option>
            <option value="IN">{t.inStock}</option>
            <option value="LOW">{t.low}</option>
            <option value="OUT">{t.out}</option>
          </Select>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-hairline bg-canvas">
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface text-xs font-semibold text-slate">
              <tr>
                {[
                  t.code,
                  t.item,
                  t.category,
                  t.color,
                  t.size,
                  t.pcs,
                  t.sell,
                  ...(data.role === 'OWNER' ? [t.cost, t.total] : []),
                ].map((label) => (
                  <th
                    key={label}
                    className={`whitespace-nowrap border-b border-hairline px-3 py-3 ${
                      ([t.pcs, t.sell, t.cost, t.total] as readonly string[]).includes(
                        label,
                      )
                        ? 'text-right'
                        : ''
                    }`}
                  >
                    {label}
                  </th>
                ))}
                <th className="border-b border-hairline px-3 py-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="hover:bg-surface-soft">
                  <td className="px-3 py-3 font-mono text-xs">{row.itemCode}</td>
                  <td className="px-3 py-3">
                    <p className="font-medium">{row.nameEn}</p>
                    <p className="mm text-xs text-steel">{row.nameMm}</p>
                  </td>
                  <td className="px-3 py-3">{row.categoryCode}</td>
                  <td className="px-3 py-3">{row.colorCode}</td>
                  <td className="px-3 py-3">{row.size}</td>
                  <td
                    className={`px-3 py-3 text-right font-medium tabular-nums ${
                      row.currentPcs === 0
                        ? 'text-error'
                        : row.currentPcs <= 2
                          ? 'text-warning'
                          : ''
                    }`}
                  >
                    {row.currentPcs}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {money(row.sellPrice)}
                  </td>
                  {data.role === 'OWNER' && (
                    <>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {money(row.avgUnitCost ?? '0')}
                      </td>
                      <td className="px-3 py-3 text-right font-medium tabular-nums">
                        {money(row.totalValue ?? '0')}
                      </td>
                    </>
                  )}
                  <td className="px-3 py-3">
                    <div className="flex justify-end gap-1">
                      {data.role === 'OWNER' && (
                        <button
                          type="button"
                          onClick={() => onAdjust(row)}
                          className="rounded-md p-2 text-steel hover:bg-surface"
                          title={t.adjust}
                        >
                          <SlidersHorizontal size={16} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onHistory(row)}
                        className="rounded-md p-2 text-steel hover:bg-surface"
                        title={t.history}
                      >
                        <History size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="divide-y divide-hairline md:hidden">
          {rows.map((row) => (
            <div key={row.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs">{row.itemCode}</p>
                  <p className="mt-1 font-medium">{row.nameEn}</p>
                  <p className="mm text-xs text-steel">{row.nameMm}</p>
                </div>
                <span
                  className={`rounded-md px-2 py-1 text-xs ${
                    row.currentPcs === 0
                      ? 'bg-tint-rose text-error'
                      : row.currentPcs <= 2
                        ? 'bg-tint-peach text-warning'
                        : 'bg-tint-mint text-[#0e6b22]'
                  }`}
                >
                  {row.currentPcs} {t.pcs}
                </span>
              </div>
              <div className="mt-3 flex items-end justify-between text-xs text-steel">
                <span>
                  {row.categoryCode} · {row.colorCode} · {row.size}
                  <br />
                  {t.sell}:{' '}
                  <span className="tabular-nums text-charcoal">
                    {money(row.sellPrice)}
                  </span>
                  {data.role === 'OWNER' && (
                    <>
                      <br />
                      {t.total}:{' '}
                      <span className="tabular-nums text-charcoal">
                        {money(row.totalValue ?? '0')}
                      </span>
                    </>
                  )}
                </span>
                <span className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => onHistory(row)}
                    className="rounded-md border border-hairline p-2"
                    aria-label={t.history}
                  >
                    <History size={16} />
                  </button>
                  {data.role === 'OWNER' && (
                    <button
                      type="button"
                      onClick={() => onAdjust(row)}
                      className="rounded-md border border-hairline p-2"
                      aria-label={t.adjust}
                    >
                      <SlidersHorizontal size={16} />
                    </button>
                  )}
                </span>
              </div>
            </div>
          ))}
        </div>

        {rows.length === 0 && (
          <p className="p-8 text-center text-sm text-steel">{t.noRows}</p>
        )}
      </div>
    </>
  );
}

function Products({
  data,
  locale,
  onEdit,
  onGenerate,
}: {
  data: StockData;
  locale: 'en' | 'mm';
  onEdit: (p: StockData['products'][number]) => void;
  onGenerate: (p: StockData['products'][number]) => void;
}) {
  const t = copy[locale];
  const [query, setQuery] = useState('');
  const list = data.products.filter((p) =>
    `${p.nameEn} ${p.nameMm}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <section className="rounded-lg border border-hairline bg-canvas">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline p-4">
        <div className="relative w-full max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-3 text-steel"
            size={18}
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.search}
            className="pl-10"
          />
        </div>
      </div>
      <div className="divide-y divide-hairline">
        {list.map((product) => (
          <div
            key={product.id}
            className="flex flex-wrap items-center justify-between gap-3 p-4"
          >
            <div>
              <p className="font-medium">{product.nameEn}</p>
              <p className="mm text-sm text-steel">{product.nameMm}</p>
              <p className="mt-1 text-xs text-steel">
                {product.categoryCode}-{String(product.seqNumber).padStart(3, '0')}{' '}
                · {product.isActive ? t.active : t.inactive}
              </p>
            </div>
            {data.role === 'OWNER' && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onEdit(product)}
                  className="inline-flex min-h-10 items-center gap-1 rounded-md border border-hairline-strong px-3 text-sm hover:bg-surface"
                >
                  <Pencil size={15} />
                  {t.editProduct}
                </button>
                <button
                  type="button"
                  onClick={() => onGenerate(product)}
                  className="inline-flex min-h-10 items-center gap-1 rounded-md bg-primary px-3 text-sm text-white hover:bg-primary-hover"
                >
                  <PackagePlus size={15} />
                  {t.generate}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function Colors({
  data,
  locale,
  onAdd,
}: {
  data: StockData;
  locale: 'en' | 'mm';
  onAdd?: () => void;
}) {
  const t = copy[locale];
  return (
    <section className="rounded-lg border border-hairline bg-canvas">
      <div className="flex items-center justify-between border-b border-hairline p-4">
        <h2 className="font-semibold">{t.colors}</h2>
        {data.role === 'OWNER' && onAdd && (
          <button
            type="button"
            onClick={onAdd}
            className="min-h-10 rounded-md bg-primary px-3 text-sm text-white hover:bg-primary-hover"
          >
            {t.addColor}
          </button>
        )}
      </div>
      <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        {data.colors.map((color) => (
          <div
            key={color.id}
            className="flex items-center gap-3 rounded-md border border-hairline p-3"
          >
            <span
              className="h-7 w-7 shrink-0 rounded-full border border-hairline-strong"
              style={{
                backgroundColor: color.hexCode || '#f0eeec',
              }}
            />
            <div>
              <p className="font-mono text-xs">{color.code}</p>
              <p className="text-sm">
                {locale === 'en' ? color.nameEn : color.nameMm}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

type ModalProps = { locale: 'en' | 'mm'; pending: boolean; onClose: () => void };

function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-primary/30 p-0 sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-xl border border-hairline bg-canvas p-5 sm:rounded-lg">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-primary">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-md px-3 text-sm text-steel hover:bg-surface"
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function ProductModal({
  data,
  locale,
  product,
  pending,
  onClose,
  onSave,
}: ModalProps & {
  data: StockData;
  product: StockData['products'][number] | null;
  onSave: (input: Parameters<typeof createProduct>[0]) => void;
}) {
  const t = copy[locale];
  const [nameEn, setNameEn] = useState(product?.nameEn ?? '');
  const [nameMm, setNameMm] = useState(product?.nameMm ?? '');
  const [categoryId, setCategoryId] = useState(
    product?.categoryId ?? data.categories[0]?.id ?? '',
  );
  const [cost, setCost] = useState(product?.defaultCost ?? '0');
  const [sell, setSell] = useState(product?.defaultSellPrice ?? '0');
  const [isActive, setActive] = useState(product?.isActive ?? true);
  const [isSet, setSet] = useState(product?.isSet ?? false);
  const [splitTopProductId, setSplitTopProductId] = useState<string | null>(
    product?.splitTopProductId ?? null,
  );
  const [splitPantProductId, setSplitPantProductId] = useState<string | null>(
    product?.splitPantProductId ?? null,
  );

  const submit = () =>
    onSave({
      nameEn,
      nameMm,
      categoryId,
      defaultCost: Number(cost),
      defaultSellPrice: Number(sell),
      isActive,
      isSet,
      splitTopProductId: isSet ? splitTopProductId : null,
      splitPantProductId: isSet ? splitPantProductId : null,
    });

  return (
    <Modal title={product ? t.editProduct : t.addProduct} onClose={onClose}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.nameEn}>
          <Input value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
        </Field>
        <Field label={t.nameMm}>
          <Input value={nameMm} onChange={(e) => setNameMm(e.target.value)} />
        </Field>
        <Field label={t.category}>
          <Select
            value={categoryId}
            disabled={Boolean(product && product.variantCount > 0)}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            {data.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {locale === 'en' ? c.nameEn : c.nameMm}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t.defaultCost}>
          <Input
            type="number"
            min="0"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
          />
        </Field>
        <Field label={t.sellPrice}>
          <Input
            type="number"
            min="0"
            value={sell}
            onChange={(e) => setSell(e.target.value)}
          />
        </Field>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setActive(e.target.checked)}
          />
          {t.active}
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={isSet}
            onChange={(e) => setSet(e.target.checked)}
          />
          {t.set}
        </label>
        {isSet && (
          <>
            <Field label={t.splitTop}>
              <Select
                value={splitTopProductId ?? ''}
                onChange={(e) => setSplitTopProductId(e.target.value || null)}
              >
                <option value="">—</option>
                {data.products
                  .filter((item) => item.id !== product?.id)
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.nameEn}
                    </option>
                  ))}
              </Select>
            </Field>
            <Field label={t.splitPant}>
              <Select
                value={splitPantProductId ?? ''}
                onChange={(e) => setSplitPantProductId(e.target.value || null)}
              >
                <option value="">—</option>
                {data.products
                  .filter((item) => item.id !== product?.id)
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.nameEn}
                    </option>
                  ))}
              </Select>
            </Field>
          </>
        )}
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="min-h-11 rounded-md border border-hairline-strong px-4 text-sm"
        >
          {t.cancel}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={submit}
          className="min-h-11 rounded-md bg-primary px-4 text-sm text-white disabled:opacity-60"
        >
          {t.save}
        </button>
      </div>
    </Modal>
  );
}

function VariantModal({
  data,
  locale,
  product,
  pending,
  onClose,
  onSave,
}: ModalProps & {
  data: StockData;
  product: StockData['products'][number];
  onSave: (input: Parameters<typeof generateVariants>[0]) => void;
}) {
  const t = copy[locale];
  const category = data.categories.find((item) => item.id === product.categoryId);
  const available = category?.defaultSizes ?? [];
  const [colors, setColors] = useState<string[]>(
    data.colors[0]?.id ? [data.colors[0].id] : [],
  );
  const [sizes, setSizes] = useState<string[]>(available);
  const [custom, setCustom] = useState('');
  const toggle = (value: string) =>
    setSizes((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value],
    );

  return (
    <Modal title={t.generate} onClose={onClose}>
      <div className="space-y-5">
        <Field label={t.colorsChoose}>
          <div className="flex flex-wrap gap-2">
            {data.colors.map((color) => (
              <button
                type="button"
                key={color.id}
                onClick={() =>
                  setColors((current) =>
                    current.includes(color.id)
                      ? current.filter((id) => id !== color.id)
                      : [...current, color.id],
                  )
                }
                className={`rounded-md border px-3 py-2 text-sm ${
                  colors.includes(color.id)
                    ? 'border-primary bg-primary text-white'
                    : 'border-hairline-strong'
                }`}
              >
                {color.code}
              </button>
            ))}
          </div>
        </Field>
        <Field label={t.sizes}>
          <div className="flex flex-wrap gap-2">
            {available.map((value) => (
              <button
                type="button"
                key={value}
                onClick={() => toggle(value)}
                className={`rounded-md border px-3 py-2 text-sm ${
                  sizes.includes(value)
                    ? 'border-primary bg-primary text-white'
                    : 'border-hairline-strong'
                }`}
              >
                {value}
              </button>
            ))}
          </div>
        </Field>
        <div className="flex gap-2">
          <Input
            value={custom}
            onChange={(e) => setCustom(e.target.value.toUpperCase())}
            placeholder={t.customSize}
          />
          <button
            type="button"
            onClick={() => {
              const cleaned = custom.trim().toUpperCase();
              if (cleaned && !sizes.includes(cleaned)) {
                setSizes([...sizes, cleaned]);
                setCustom('');
              }
            }}
            className="min-h-11 rounded-md border border-hairline-strong px-3 text-sm"
          >
            {t.addSize}
          </button>
        </div>
        <div className="rounded-md bg-surface p-3">
          <p className="mb-2 text-xs font-semibold text-slate">{t.code}</p>
          <div className="flex flex-wrap gap-2 font-mono text-xs">
            {data.colors
              .filter((c) => colors.includes(c.id))
              .flatMap((c) =>
                sizes.map((s) => (
                  <span
                    key={`${c.code}-${s}`}
                    className="rounded-sm bg-tint-gray px-2 py-1"
                  >
                    {product.categoryCode}-
                    {String(product.seqNumber).padStart(3, '0')}-{c.code}-{s}
                  </span>
                )),
              )}
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-md border border-hairline-strong px-4 text-sm"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            disabled={pending || colors.length === 0 || sizes.length === 0}
            onClick={() =>
              onSave({ productId: product.id, colorIds: colors, sizes })
            }
            className="min-h-11 rounded-md bg-primary px-4 text-sm text-white disabled:opacity-60"
          >
            {t.save}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function ColorModal({
  locale,
  pending,
  onClose,
  onSave,
}: ModalProps & {
  onSave: (input: Parameters<typeof createColor>[0]) => void;
}) {
  const t = copy[locale];
  const [code, setCode] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [nameMm, setNameMm] = useState('');
  const [hex, setHex] = useState('');
  return (
    <Modal title={t.addColor} onClose={onClose}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Code">
          <Input
            value={code}
            maxLength={4}
            placeholder="BLK"
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
        </Field>
        <Field label="Hex">
          <Input
            value={hex}
            maxLength={7}
            placeholder="#0A1530"
            onChange={(e) => setHex(e.target.value)}
          />
        </Field>
        <Field label={t.nameEn}>
          <Input value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
        </Field>
        <Field label={t.nameMm}>
          <Input value={nameMm} onChange={(e) => setNameMm(e.target.value)} />
        </Field>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="min-h-11 rounded-md border border-hairline-strong px-4 text-sm"
        >
          {t.cancel}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            onSave({ code, nameEn, nameMm, hexCode: hex.trim() || null })
          }
          className="min-h-11 rounded-md bg-primary px-4 text-sm text-white disabled:opacity-60"
        >
          {t.save}
        </button>
      </div>
    </Modal>
  );
}

function AdjustModal({
  locale,
  row,
  pending,
  onClose,
  onSave,
}: ModalProps & {
  row: StockRow;
  onSave: (input: Parameters<typeof adjustStock>[0]) => void;
}) {
  const t = copy[locale];
  const [movementType, setMovement] = useState<
    'RESTOCK' | 'ADJUSTMENT' | 'DAMAGED'
  >('RESTOCK');
  const [quantity, setQuantity] = useState('1');
  const [unitCost, setUnitCost] = useState(row.avgUnitCost ?? '0');
  const [note, setNote] = useState('');

  const changeMovement = (value: typeof movementType) => {
    setMovement(value);
    setQuantity(value === 'ADJUSTMENT' ? String(row.currentPcs) : '1');
  };
  const quantityLabel =
    movementType === 'ADJUSTMENT'
      ? t.newQuantity
      : movementType === 'DAMAGED'
        ? t.quantityDamaged
        : t.quantityToAdd;

  return (
    <Modal title={`${t.adjust} · ${row.itemCode}`} onClose={onClose}>
      <div className="space-y-4">
        <Field label={t.movement}>
          <Select
            value={movementType}
            onChange={(e) =>
              changeMovement(e.target.value as typeof movementType)
            }
          >
            <option value="RESTOCK">{t.restock}</option>
            <option value="ADJUSTMENT">{t.adjustment}</option>
            <option value="DAMAGED">{t.damaged}</option>
          </Select>
        </Field>
        <Field label={quantityLabel}>
          <Input
            type="number"
            min="0"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        </Field>
        {movementType === 'RESTOCK' ? (
          <Field label={t.unitCost}>
            <Input
              type="number"
              min="0"
              value={unitCost}
              onChange={(e) => setUnitCost(e.target.value)}
            />
          </Field>
        ) : null}
        <Field label={t.note}>
          <Input value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-md border border-hairline-strong px-4 text-sm"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              onSave({
                variantId: row.variantId,
                movementType,
                qtyChange: Number(quantity),
                unitCost: movementType === 'RESTOCK' ? Number(unitCost) : null,
                note,
              })
            }
            className="min-h-11 rounded-md bg-primary px-4 text-sm text-white disabled:opacity-60"
          >
            {t.save}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function HistoryModal({
  locale,
  row,
  onClose,
}: {
  locale: 'en' | 'mm';
  row: StockRow;
  onClose: () => void;
}) {
  const t = copy[locale];
  const [items, setItems] = useState<Awaited<
    ReturnType<typeof getMovements>
  > | null>(null);

  useEffect(() => {
    let cancelled = false;
    getMovements(row.variantId)
      .then((result) => {
        if (!cancelled) setItems(result);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, [row.variantId]);

  return (
    <Modal title={`${t.history} · ${row.itemCode}`} onClose={onClose}>
      <div className="divide-y divide-hairline">
        {items === null ? (
          <p className="py-4 text-sm text-steel">…</p>
        ) : items.length === 0 ? (
          <p className="py-4 text-sm text-steel">{t.noRows}</p>
        ) : (
          items.map((item) => (
            <div key={item.id} className="py-3">
              <div className="flex justify-between text-sm">
                <span className="font-medium">{item.movementType}</span>
                <span
                  className={`tabular-nums ${
                    item.qtyChange < 0 ? 'text-error' : 'text-[#0e6b22]'
                  }`}
                >
                  {item.qtyChange > 0 ? '+' : ''}
                  {item.qtyChange}
                </span>
              </div>
              <p className="mt-1 text-xs text-steel">
                {new Date(item.createdAt).toLocaleString()}
                {item.note ? ` · ${item.note}` : ''}
                {item.unitCost ? ` · ${money(item.unitCost)}` : ''}
              </p>
            </div>
          ))
        )}
      </div>
    </Modal>
  );
}
