'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CheckCircle2,
  CirclePlus,
  History,
  Info,
  Layers,
  PackageCheck,
  PackagePlus,
  PackageX,
  Palette,
  Pencil,
  Search,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  adjustStock,
  createColor,
  createProduct,
  deleteColor,
  deleteProduct,
  deleteVariant,
  generateVariants,
  getMovements,
  updateColor,
  updateProduct,
  type ActionResult,
} from '@/actions/stock.actions';
import { RefreshButton } from '@/components/shared/refresh-button';
import { cleanNumericInput } from '@/lib/number-input';
import { formatDateTime } from '@/lib/format';
import type { StockData, StockRow } from '@/lib/stock-data';

type Props = { data: StockData; locale: 'en' | 'mm' };
type Tab = 'stock' | 'products' | 'colors';

const copy = {
  en: {
    eyebrow: 'Catalog & inventory',
    stock: 'Stock List',
    products: 'Products',
    colors: 'Colors',
    search: 'Search ItemCode, English or Burmese name',
    category: 'Category',
    color: 'Color',
    size: 'Size',
    status: 'Stock status',
    all: 'All',
    inStock: 'Safe (In Stock)',
    low: 'Low Stock (1–2)',
    out: 'Out of Stock (0)',
    variants: 'Total Variants',
    pieces: 'Total Pieces',
    lowCount: 'Low Stock',
    outCount: 'Out of Stock',
    valuation: 'Total Stock Valuation',
    code: 'ItemCode',
    item: 'Item (EN / MM)',
    pcs: 'Pcs',
    sell: 'Sell Price',
    cost: 'Avg Cost',
    total: 'Total Value',
    addProduct: 'Add Product',
    editProduct: 'Edit Product',
    generate: 'Add Variants',
    addColor: 'Add Color',
    editColor: 'Edit Color',
    delete: 'Delete',
    deleting: 'Deleting…',
    deleted: 'Deleted successfully.',
    confirmDeleteTitle: 'Confirm permanent delete',
    confirmDeleteProduct:
      'Delete this product and its unused variants? Products with sales, purchase orders, or returns are protected and cannot be deleted.',
    confirmDeleteVariant:
      'Delete this SKU variant? Variants with sales, purchase orders, or returns cannot be deleted.',
    confirmDeleteColor:
      'Delete this color? Colors currently used by product variants cannot be deleted.',
    adjust: 'Update Stock',
    history: 'Movement History',
    save: 'Save',
    saving: 'Saving…',
    cancel: 'Cancel',
    nameEn: 'English name',
    nameMm: 'Burmese name',
    defaultCost: 'Default unit cost (Ks)',
    sellPrice: 'Default sell price (Ks)',
    active: 'Active',
    inactive: 'Inactive',
    set: 'Coat one-set (can split)',
    splitTop: 'Split top product',
    splitPant: 'Split pant product',
    colorsChoose: 'Colors',
    sizes: 'Sizes',
    customSize: 'Custom size (e.g. 4XL)',
    addSize: 'Add',
    initialVariantsTitle: 'Create variants & opening stock now',
    initialVariantsHint:
      'Selected sizes & colors appear in Stock List and POS immediately.',
    openingStockLabel: 'Opening stock per variant (Pcs)',
    openingStockHint:
      'Leave at 0 to create empty SKUs, or enter starting count (valued at default cost).',
    previewSummary: 'Variants to create',
    totalOpeningPcs: 'Total opening pcs',
    howItWorksTitle: 'How Product & Stock work',
    howItWorksBody:
      '1) Add Product creates the item + its size/color variants (and optional opening stock). 2) Click "Update Stock" on any row to Restock (+adds & updates Avg Cost), Set Exact Count (=audit fix), or mark Damaged (−removes).',
    currentStock: 'Current Stock',
    afterChange: 'After Update',
    avgCostAfter: 'New Avg Cost',
    movement: 'Stock action',
    quantityToAdd: 'Quantity to add (+)',
    newQuantity: 'Exact new stock count (=)',
    quantityDamaged: 'Damaged / lost quantity (−)',
    unitCost: 'Restock unit cost (Ks)',
    note: 'Note (optional)',
    restock: 'Add Stock',
    restockDesc: 'Adds pcs & recalculates average cost',
    adjustment: 'Set Exact',
    adjustmentDesc: 'Overwrites count to match shelf audit',
    damaged: 'Damaged',
    damagedDesc: 'Subtracts broken or lost pieces',
    noRows: 'No stock rows match these filters.',
    confirm: 'Saved successfully.',
    safe: 'Safe',
    lowBadge: 'Low',
    outBadge: 'Out',
    variantsCount: 'variants',
  },
  mm: {
    eyebrow: 'ကုန်ပစ္စည်းနှင့် စတော့',
    stock: 'စတော့စာရင်း',
    products: 'ကုန်ပစ္စည်းများ',
    colors: 'အရောင်များ',
    search: 'ItemCode၊ အင်္ဂလိပ် သို့မဟုတ် မြန်မာအမည် ရှာရန်',
    category: 'အမျိုးအစား',
    color: 'အရောင်',
    size: 'အရွယ်',
    status: 'စတော့အခြေအနေ',
    all: 'အားလုံး',
    inStock: 'လုံလောက် (ရှိနေသည်)',
    low: 'စတော့နည်း (၁–၂)',
    out: 'စတော့ကုန် (၀)',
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
    generate: 'မျိုးကွဲထပ်ထည့်ရန်',
    addColor: 'အရောင်ထည့်ရန်',
    editColor: 'အရောင်ပြင်ရန်',
    delete: 'ဖျက်မည်',
    deleting: 'ဖျက်နေသည်…',
    deleted: 'အောင်မြင်စွာဖျက်ပြီးပါပြီ။',
    confirmDeleteTitle: 'အပြီးဖျက်ရန် အတည်ပြုပါ',
    confirmDeleteProduct:
      'ဤကုန်ပစ္စည်းနှင့် အသုံးမပြုရသေးသော မျိုးကွဲများကို ဖျက်မည်လား? အရောင်း၊ ဝယ်ယူမှု သို့မဟုတ် ပြန်အမ်းမှုရှိပြီးသော ပစ္စည်းများကို မဖျက်နိုင်ပါ။',
    confirmDeleteVariant:
      'ဤ SKU မျိုးကွဲကို ဖျက်မည်လား? အရောင်း၊ ဝယ်ယူမှု သို့မဟုတ် ပြန်အမ်းမှုရှိပြီးသော မျိုးကွဲများကို မဖျက်နိုင်ပါ။',
    confirmDeleteColor:
      'ဤအရောင်ကို ဖျက်မည်လား? ကုန်ပစ္စည်းမျိုးကွဲများတွင် အသုံးပြုနေသော အရောင်များကို မဖျက်နိုင်ပါ။',
    adjust: 'စတော့ပြင်ရန်',
    history: 'လှုပ်ရှားမှုမှတ်တမ်း',
    save: 'သိမ်းမည်',
    saving: 'သိမ်းဆည်းနေသည်…',
    cancel: 'မလုပ်တော့ပါ',
    nameEn: 'အင်္ဂလိပ်အမည်',
    nameMm: 'မြန်မာအမည်',
    defaultCost: 'မူလကုန်ကျစရိတ် (ကျပ်)',
    sellPrice: 'မူလရောင်းဈေး (ကျပ်)',
    active: 'ဖွင့်ထား',
    inactive: 'ပိတ်ထား',
    set: 'ကုတ်ဝမ်းဆက် (ခွဲရောင်းနိုင်)',
    splitTop: 'ခွဲမည့် အပေါ်ပိုင်း',
    splitPant: 'ခွဲမည့် ဘောင်းဘီ',
    colorsChoose: 'အရောင်များ',
    sizes: 'အရွယ်များ',
    customSize: 'စိတ်ကြိုက်အရွယ်',
    addSize: 'ထည့်မည်',
    initialVariantsTitle: 'မျိုးကွဲများနှင့် အဖွင့်စတော့ တစ်ခါတည်းဖန်တီးမည်',
    initialVariantsHint:
      'ရွေးချယ်ထားသော အရွယ်နှင့် အရောင်များသည် စတော့စာရင်းနှင့် POS တွင် ချက်ချင်းပေါ်ပါမည်။',
    openingStockLabel: 'မျိုးကွဲတစ်ခုလျှင် အဖွင့်စတော့ (ခု)',
    openingStockHint:
      '၀ ထားပါက အလွတ်ဖန်တီးမည်၊ အရေအတွက်ထည့်ပါက မူလကုန်ကျစရိတ်ဖြင့် စတော့ဝင်ပါမည်။',
    previewSummary: 'ဖန်တီးမည့် မျိုးကွဲ',
    totalOpeningPcs: 'စုစုပေါင်း အဖွင့်စတော့',
    howItWorksTitle: 'ကုန်ပစ္စည်းနှင့် စတော့ ထည့်သွင်းပုံ',
    howItWorksBody:
      '၁) "ကုန်ပစ္စည်းထည့်ရန်" ဖြင့် ပစ္စည်း + အရွယ်/အရောင် မျိုးကွဲများနှင့် အဖွင့်စတော့ကို တစ်ခါတည်း ထည့်နိုင်ပါသည်။ ၂) စတော့တိုး/ပြင်/ပျက်စီး မှတ်ရန် "စတော့ပြင်ရန်" ကို နှိပ်ပါ။',
    currentStock: 'လက်ရှိစတော့',
    afterChange: 'ပြင်ပြီးနောက်',
    avgCostAfter: 'ပျမ်းမျှကုန်ကျစရိတ်အသစ်',
    movement: 'စတော့လုပ်ဆောင်ချက်',
    quantityToAdd: 'ထပ်ထည့်မည့်အရေအတွက် (+)',
    newQuantity: 'စတော့အရေအတွက် အတိအကျ (=)',
    quantityDamaged: 'ပျက်စီး/ပျောက်ဆုံး အရေအတွက် (−)',
    unitCost: 'တစ်ခုကုန်ကျစရိတ် (ကျပ်)',
    note: 'မှတ်ချက် (မထည့်လည်းရ)',
    restock: 'စတော့ဖြည့်',
    restockDesc: 'စတော့ထပ်ပေါင်းပြီး ပျမ်းမျှကုန်ကျစရိတ် ပြန်တွက်မည်',
    adjustment: 'အတိအကျသတ်မှတ်',
    adjustmentDesc: 'စင်ပေါ်ရှိ အရေအတွက်အတိုင်း တိုက်ရိုက်ပြင်မည်',
    damaged: 'ပျက်စီး',
    damagedDesc: 'ပျက်စီး/ပျောက်ဆုံး အရေအတွက် နုတ်မည်',
    noRows: 'ဤစစ်ထုတ်မှုနှင့် ကိုက်ညီသော စတော့မရှိပါ။',
    confirm: 'အောင်မြင်စွာသိမ်းဆည်းပြီးပါပြီ။',
    safe: 'လုံလောက်',
    lowBadge: 'နည်း',
    outBadge: 'ကုန်',
    variantsCount: 'မျိုးကွဲ',
  },
} as const;

function money(value: string | number): string {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number)) return '0 Ks';
  return `${number.toLocaleString('en-US', { maximumFractionDigits: 2 })} Ks`;
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block text-sm font-medium leading-relaxed text-charcoal">
      {label}
      <span className="mt-1 block">{children}</span>
      {hint ? (
        <span className="mt-1 block text-xs font-normal text-steel">
          {hint}
        </span>
      ) : null}
    </label>
  );
}

function Input({
  className = '',
  onChange,
  onFocus,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  const isNumber = props.type === 'number';
  return (
    <input
      {...props}
      placeholder={props.placeholder ?? (isNumber ? '0' : undefined)}
      onFocus={(event) => {
        if (isNumber && event.currentTarget.value === '0') {
          event.currentTarget.value = '';
          onChange?.(event as unknown as React.ChangeEvent<HTMLInputElement>);
        }
        onFocus?.(event);
      }}
      onChange={(event) => {
        if (isNumber) {
          const cleaned = cleanNumericInput(event.currentTarget.value);
          if (cleaned !== event.currentTarget.value) {
            event.currentTarget.value = cleaned;
          }
        }
        onChange?.(event);
      }}
      className={`h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 text-sm text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20 ${className}`}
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
      className={`h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 text-sm text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20 disabled:bg-surface disabled:text-steel ${className}`}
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
  const [editingColor, setEditingColor] = useState<
    StockData['colors'][number] | null
  >(null);
  const [confirmDelete, setConfirmDelete] = useState<{
    kind: 'product' | 'variant' | 'color';
    id: string;
    label: string;
    description: string;
  } | null>(null);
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
          (status === 'IN' && row.currentPcs >= 3) ||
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

  const run = (
    operation: Promise<ActionResult<unknown>>,
    success: string = t.confirm,
  ) => {
    if (lock.current) return;
    lock.current = true;
    startTransition(() => {
      setError('');
      setMessage('');
      operation
        .then((result) => {
          if (!result.ok) {
            setError(result.error);
            return;
          }
          setMessage(success);
          setModal(null);
          setEditingColor(null);
          setConfirmDelete(null);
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
          <p className="text-sm text-steel">{t.eyebrow}</p>
          <h1 className="font-display mt-1 text-2xl font-bold leading-relaxed text-primary sm:text-3xl">
            {t.stock}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RefreshButton locale={locale} />
          {data.role === 'OWNER' && (
            <button
              type="button"
              onClick={() => {
                setEditingProduct(null);
                setModal('product');
              }}
              className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white shadow-[0_1px_2px_rgba(10,21,48,0.16)] transition hover:bg-primary-hover"
            >
              <CirclePlus size={17} />
              {t.addProduct}
            </button>
          )}
        </div>
      </div>

      {data.role === 'OWNER' && (
        <div className="flex items-start gap-3 rounded-lg border border-hairline bg-surface-soft px-4 py-3 text-xs leading-relaxed text-slate">
          <Info size={16} className="mt-0.5 shrink-0 text-primary" />
          <div>
            <span className="font-semibold text-primary">
              {t.howItWorksTitle}:{' '}
            </span>
            {t.howItWorksBody}
          </div>
        </div>
      )}

      <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-hairline">
        <button
          type="button"
          onClick={() => setTab('stock')}
          className={`min-h-11 whitespace-nowrap border-b-2 px-3 text-sm font-medium transition ${
            tab === 'stock'
              ? 'border-primary text-primary'
              : 'border-transparent text-steel hover:text-charcoal'
          }`}
        >
          <Boxes className="mr-2 inline" size={16} />
          {t.stock}
        </button>
        <button
          type="button"
          onClick={() => setTab('products')}
          className={`min-h-11 whitespace-nowrap border-b-2 px-3 text-sm font-medium transition ${
            tab === 'products'
              ? 'border-primary text-primary'
              : 'border-transparent text-steel hover:text-charcoal'
          }`}
        >
          <PackagePlus className="mr-2 inline" size={16} />
          {t.products}
        </button>
        <button
          type="button"
          onClick={() => setTab('colors')}
          className={`min-h-11 whitespace-nowrap border-b-2 px-3 text-sm font-medium transition ${
            tab === 'colors'
              ? 'border-primary text-primary'
              : 'border-transparent text-steel hover:text-charcoal'
          }`}
        >
          <Palette className="mr-2 inline" size={16} />
          {t.colors}
        </button>
      </div>

      {message && (
        <p className="flex items-center gap-2 rounded-md border border-success/25 bg-tint-mint px-3.5 py-2.5 text-sm font-medium text-[#0e6b22]">
          <CheckCircle2 size={16} />
          {message}
        </p>
      )}
      {error && (
        <p className="flex items-center gap-2 rounded-md border border-error/25 bg-tint-rose px-3.5 py-2.5 text-sm font-medium text-[#9b1c1c]">
          <AlertTriangle size={16} />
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
            setError('');
            setSelected(row);
            setModal('adjust');
          }}
          onHistory={(row) => {
            setSelected(row);
            setModal('history');
          }}
          onDelete={(row) => {
            setError('');
            setConfirmDelete({
              kind: 'variant',
              id: row.variantId,
              label: `${row.itemCode} · ${locale === 'en' ? row.nameEn : row.nameMm}`,
              description: t.confirmDeleteVariant,
            });
          }}
        />
      ) : tab === 'products' ? (
        <Products
          data={data}
          locale={locale}
          onEdit={(product) => {
            setError('');
            setEditingProduct(product);
            setModal('product');
          }}
          onGenerate={(product) => {
            setError('');
            setEditingProduct(product);
            setModal('variant');
          }}
          onDelete={(product) => {
            setError('');
            setConfirmDelete({
              kind: 'product',
              id: product.id,
              label: `${product.categoryCode}-${String(product.seqNumber).padStart(3, '0')} · ${locale === 'en' ? product.nameEn : product.nameMm}`,
              description: t.confirmDeleteProduct,
            });
          }}
        />
      ) : (
        <Colors
          data={data}
          locale={locale}
          onAdd={() => {
            setError('');
            setEditingColor(null);
            setModal('color');
          }}
          onEdit={(item) => {
            setError('');
            setEditingColor(item);
            setModal('color');
          }}
          onDelete={(item) => {
            setError('');
            setConfirmDelete({
              kind: 'color',
              id: item.id,
              label: `${item.code} · ${locale === 'en' ? item.nameEn : item.nameMm}`,
              description: t.confirmDeleteColor,
            });
          }}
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
          color={editingColor}
          pending={pending}
          onClose={() => {
            setModal(null);
            setEditingColor(null);
          }}
          onSave={(input) =>
            run(
              editingColor
                ? updateColor(editingColor.id, input)
                : createColor(input),
            )
          }
        />
      )}
      {confirmDelete && (
        <ConfirmDeleteModal
          locale={locale}
          label={confirmDelete.label}
          description={confirmDelete.description}
          error={error}
          pending={pending}
          onClose={() => {
            setConfirmDelete(null);
            setError('');
          }}
          onConfirm={() => {
            if (confirmDelete.kind === 'product') {
              run(deleteProduct(confirmDelete.id), t.deleted);
            } else if (confirmDelete.kind === 'variant') {
              run(deleteVariant(confirmDelete.id), t.deleted);
            } else {
              run(deleteColor(confirmDelete.id), t.deleted);
            }
          }}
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
  const hasLow = data.summary.lowStock > 0;
  const hasOut = data.summary.outOfStock > 0;

  return (
    <div
      className={`grid grid-cols-2 gap-3 ${
        data.role === 'OWNER' ? 'lg:grid-cols-5' : 'lg:grid-cols-4'
      }`}
    >
      <div className="ui-card p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-steel">{t.variants}</p>
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-surface text-primary">
            <Layers size={16} />
          </span>
        </div>
        <p className="mt-2 text-2xl font-semibold tabular-nums text-primary">
          {data.summary.totalVariants.toLocaleString('en-US')}
        </p>
      </div>

      <div className="ui-card p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-steel">{t.pieces}</p>
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-tint-mint text-[#0e6b22]">
            <PackageCheck size={16} />
          </span>
        </div>
        <p className="mt-2 text-2xl font-semibold tabular-nums text-[#0e6b22]">
          {data.summary.totalPieces.toLocaleString('en-US')}
        </p>
      </div>

      <div
        className={`ui-card p-4 ${
          hasLow ? 'border-warning/30 bg-tint-peach/20' : ''
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-steel">{t.lowCount}</p>
          <span
            className={`flex h-8 w-8 items-center justify-center rounded-md ${
              hasLow
                ? 'bg-tint-peach text-[#793400]'
                : 'bg-tint-mint text-[#0e6b22]'
            }`}
          >
            <AlertTriangle size={16} />
          </span>
        </div>
        <p
          className={`mt-2 text-2xl font-semibold tabular-nums ${
            hasLow ? 'text-[#793400]' : 'text-[#0e6b22]'
          }`}
        >
          {data.summary.lowStock.toLocaleString('en-US')}
        </p>
      </div>

      <div
        className={`ui-card p-4 ${
          hasOut ? 'border-error/30 bg-tint-rose/25' : ''
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-steel">{t.outCount}</p>
          <span
            className={`flex h-8 w-8 items-center justify-center rounded-md ${
              hasOut
                ? 'bg-tint-rose text-[#9b1c1c]'
                : 'bg-tint-mint text-[#0e6b22]'
            }`}
          >
            <PackageX size={16} />
          </span>
        </div>
        <p
          className={`mt-2 text-2xl font-semibold tabular-nums ${
            hasOut ? 'text-[#9b1c1c]' : 'text-[#0e6b22]'
          }`}
        >
          {data.summary.outOfStock.toLocaleString('en-US')}
        </p>
      </div>

      {data.role === 'OWNER' && (
        <div className="col-span-2 rounded-lg bg-gradient-to-br from-[#0a1530] to-[#172b58] p-4 text-white shadow-[0_4px_14px_rgba(10,21,48,0.16)] lg:col-span-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-white/75">{t.valuation}</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-white/15 text-white">
              <TrendingUp size={16} />
            </span>
          </div>
          <p className="mt-2 text-xl font-semibold tabular-nums">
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
  onDelete: (row: StockRow) => void;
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
  onDelete,
}: StockListProps) {
  const t = copy[locale];
  const sizes = Array.from(new Set(data.rows.map((row) => row.size))).sort();
  return (
    <>
      <Summary data={data} locale={locale} />
      <div className="ui-card p-3">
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

      <div className="ui-card overflow-hidden">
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
                    className={`whitespace-nowrap border-b border-hairline px-3.5 py-3 ${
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
                <th className="border-b border-hairline px-3.5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline-soft">
              {rows.map((row) => (
                <tr key={row.id} className="transition hover:bg-surface-soft">
                  <td className="px-3.5 py-3">
                    <span className="rounded-sm bg-tint-gray px-2 py-0.5 font-mono text-xs text-charcoal">
                      {row.itemCode}
                    </span>
                  </td>
                  <td className="px-3.5 py-3">
                    <p className="font-medium text-ink">{row.nameEn}</p>
                    <p className="mm text-xs text-steel">{row.nameMm}</p>
                  </td>
                  <td className="px-3.5 py-3 text-slate">{row.categoryCode}</td>
                  <td className="px-3.5 py-3 text-slate">{row.colorCode}</td>
                  <td className="px-3.5 py-3 font-medium">{row.size}</td>
                  <td className="px-3.5 py-3 text-right">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold tabular-nums ${
                        row.currentPcs === 0
                          ? 'border-error/25 bg-tint-rose text-[#9b1c1c]'
                          : row.currentPcs <= 2
                            ? 'border-warning/25 bg-tint-peach text-[#793400]'
                            : 'border-success/25 bg-tint-mint text-[#0e6b22]'
                      }`}
                    >
                      {row.currentPcs}
                    </span>
                  </td>
                  <td className="px-3.5 py-3 text-right tabular-nums">
                    {money(row.sellPrice)}
                  </td>
                  {data.role === 'OWNER' && (
                    <>
                      <td className="px-3.5 py-3 text-right tabular-nums text-slate">
                        {money(row.avgUnitCost ?? '0')}
                      </td>
                      <td className="px-3.5 py-3 text-right font-medium tabular-nums text-ink">
                        {money(row.totalValue ?? '0')}
                      </td>
                    </>
                  )}
                  <td className="px-3.5 py-3">
                    <div className="flex justify-end gap-1.5">
                      {data.role === 'OWNER' && (
                        <button
                          type="button"
                          onClick={() => onAdjust(row)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-hairline-strong bg-canvas px-2.5 text-xs font-medium text-charcoal transition hover:bg-surface"
                          title={t.adjust}
                        >
                          <SlidersHorizontal size={14} />
                          <span className="hidden xl:inline">{t.adjust}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onHistory(row)}
                        className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-md border border-hairline text-steel transition hover:bg-surface hover:text-ink"
                        title={t.history}
                      >
                        <History size={15} />
                      </button>
                      {data.role === 'OWNER' && (
                        <button
                          type="button"
                          onClick={() => onDelete(row)}
                          className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-md border border-error/25 text-[#9b1c1c] transition hover:bg-tint-rose"
                          title={t.delete}
                          aria-label={t.delete}
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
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
                  <span className="rounded-sm bg-tint-gray px-2 py-0.5 font-mono text-xs text-charcoal">
                    {row.itemCode}
                  </span>
                  <p className="mt-1.5 font-medium text-ink">{row.nameEn}</p>
                  <p className="mm text-xs text-steel">{row.nameMm}</p>
                </div>
                <span
                  className={`rounded-md border px-2.5 py-1 text-xs font-semibold tabular-nums ${
                    row.currentPcs === 0
                      ? 'border-error/25 bg-tint-rose text-[#9b1c1c]'
                      : row.currentPcs <= 2
                        ? 'border-warning/25 bg-tint-peach text-[#793400]'
                        : 'border-success/25 bg-tint-mint text-[#0e6b22]'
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
                  <span className="tabular-nums font-medium text-ink">
                    {money(row.sellPrice)}
                  </span>
                  {data.role === 'OWNER' && (
                    <>
                      <br />
                      {t.total}:{' '}
                      <span className="tabular-nums font-medium text-ink">
                        {money(row.totalValue ?? '0')}
                      </span>
                    </>
                  )}
                </span>
                <span className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => onHistory(row)}
                    className="min-h-10 min-w-10 rounded-md border border-hairline p-2 text-steel"
                    aria-label={t.history}
                  >
                    <History size={16} className="mx-auto" />
                  </button>
                  {data.role === 'OWNER' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onAdjust(row)}
                        className="inline-flex min-h-10 items-center gap-1 rounded-md border border-hairline-strong px-3 text-xs font-medium text-charcoal"
                      >
                        <SlidersHorizontal size={14} />
                        {t.adjust}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(row)}
                        className="min-h-10 min-w-10 rounded-md border border-error/25 p-2 text-[#9b1c1c] hover:bg-tint-rose"
                        aria-label={t.delete}
                        title={t.delete}
                      >
                        <Trash2 size={15} className="mx-auto" />
                      </button>
                    </>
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
  onDelete,
}: {
  data: StockData;
  locale: 'en' | 'mm';
  onEdit: (p: StockData['products'][number]) => void;
  onGenerate: (p: StockData['products'][number]) => void;
  onDelete: (p: StockData['products'][number]) => void;
}) {
  const t = copy[locale];
  const [query, setQuery] = useState('');
  const list = data.products.filter((p) =>
    `${p.nameEn} ${p.nameMm} ${p.categoryCode}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <section className="ui-card overflow-hidden">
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
      <div className="divide-y divide-hairline-soft">
        {list.map((product) => (
          <div
            key={product.id}
            className="flex flex-wrap items-center justify-between gap-3 p-4 transition hover:bg-surface-soft"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-sm bg-tint-gray px-2 py-0.5 font-mono text-xs text-charcoal">
                  {product.categoryCode}-
                  {String(product.seqNumber).padStart(3, '0')}
                </span>
                <span
                  className={`rounded-md border px-2 py-0.5 text-xs font-medium ${
                    product.isActive
                      ? 'border-success/25 bg-tint-mint text-[#0e6b22]'
                      : 'border-error/25 bg-tint-rose text-[#9b1c1c]'
                  }`}
                >
                  {product.isActive ? t.active : t.inactive}
                </span>
                <span className="rounded-md bg-surface px-2 py-0.5 text-xs tabular-nums text-slate">
                  {product.variantCount} {t.variantsCount}
                </span>
              </div>
              <p className="mt-1.5 font-medium text-ink">{product.nameEn}</p>
              <p className="mm text-sm text-steel">{product.nameMm}</p>
              <p className="mt-1 text-xs text-steel">
                {t.sell}:{' '}
                <span className="tabular-nums font-medium text-charcoal">
                  {money(product.defaultSellPrice)}
                </span>
                {data.role === 'OWNER' && product.defaultCost !== undefined ? (
                  <>
                    {' · '}
                    {t.cost}:{' '}
                    <span className="tabular-nums font-medium text-charcoal">
                      {money(product.defaultCost)}
                    </span>
                  </>
                ) : null}
              </p>
            </div>
            {data.role === 'OWNER' && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onEdit(product)}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-hairline-strong bg-canvas px-3 text-sm font-medium text-charcoal transition hover:bg-surface"
                >
                  <Pencil size={15} />
                  {t.editProduct}
                </button>
                <button
                  type="button"
                  onClick={() => onGenerate(product)}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-white transition hover:bg-primary-hover"
                >
                  <PackagePlus size={15} />
                  {t.generate}
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(product)}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-error/30 bg-canvas px-3 text-sm font-medium text-[#9b1c1c] transition hover:bg-tint-rose"
                  title={t.delete}
                >
                  <Trash2 size={15} />
                  {t.delete}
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
  onEdit,
  onDelete,
}: {
  data: StockData;
  locale: 'en' | 'mm';
  onAdd?: () => void;
  onEdit?: (color: StockData['colors'][number]) => void;
  onDelete?: (color: StockData['colors'][number]) => void;
}) {
  const t = copy[locale];
  return (
    <section className="ui-card overflow-hidden">
      <div className="flex items-center justify-between border-b border-hairline p-4">
        <h2 className="font-semibold text-ink">{t.colors}</h2>
        {data.role === 'OWNER' && onAdd && (
          <button
            type="button"
            onClick={onAdd}
            className="min-h-10 rounded-md bg-primary px-3.5 text-sm font-medium text-white transition hover:bg-primary-hover"
          >
            {t.addColor}
          </button>
        )}
      </div>
      <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        {data.colors.map((color) => (
          <div
            key={color.id}
            className="flex items-center justify-between gap-2 rounded-lg border border-hairline bg-surface-soft p-3 transition hover:border-hairline-strong"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span
                className="h-8 w-8 shrink-0 rounded-full border border-hairline-strong shadow-inner"
                style={{
                  backgroundColor: color.hexCode || '#f0eeec',
                }}
              />
              <div className="min-w-0">
                <p className="font-mono text-xs font-medium text-charcoal">
                  {color.code}
                </p>
                <p className="truncate text-sm text-ink">
                  {locale === 'en' ? color.nameEn : color.nameMm}
                </p>
              </div>
            </div>
            {data.role === 'OWNER' && (
              <div className="flex shrink-0 items-center gap-1">
                {onEdit && (
                  <button
                    type="button"
                    onClick={() => onEdit(color)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-hairline bg-canvas text-charcoal transition hover:bg-surface"
                    title={t.editColor}
                    aria-label={t.editColor}
                  >
                    <Pencil size={13} />
                  </button>
                )}
                {onDelete && color.code !== 'STD' && (
                  <button
                    type="button"
                    onClick={() => onDelete(color)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-error/25 bg-canvas text-[#9b1c1c] transition hover:bg-tint-rose"
                    title={t.delete}
                    aria-label={t.delete}
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            )}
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
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-primary/40 p-0 backdrop-blur-[1px] sm:items-center sm:p-4">
      <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-xl border border-hairline bg-canvas p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_20px_44px_-8px_rgba(15,15,15,0.22)] sm:rounded-lg sm:pb-5">
        <div className="mb-5 flex items-center justify-between border-b border-hairline-soft pb-3">
          <h2 className="text-lg font-semibold text-primary">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 min-w-10 rounded-md px-3 text-lg text-steel hover:bg-surface"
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
  const initialCatId = product?.categoryId ?? data.categories[0]?.id ?? '';
  const [nameEn, setNameEn] = useState(product?.nameEn ?? '');
  const [nameMm, setNameMm] = useState(product?.nameMm ?? '');
  const [categoryId, setCategoryId] = useState(initialCatId);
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

  // All-in-one initial variant + opening stock state (for new products)
  const stdColorId =
    data.colors.find((c) => c.code === 'STD')?.id ?? data.colors[0]?.id ?? '';
  const selectedCategory = data.categories.find((c) => c.id === categoryId);
  const defaultSizes = selectedCategory?.defaultSizes ?? [];
  const [createInitial, setCreateInitial] = useState(!product);
  const [selectedColors, setSelectedColors] = useState<string[]>(
    stdColorId ? [stdColorId] : [],
  );
  const [selectedSizes, setSelectedSizes] = useState<string[]>(defaultSizes);
  const [customSize, setCustomSize] = useState('');
  const [openingQty, setOpeningQty] = useState('0');

  const handleCategoryChange = (nextCategoryId: string) => {
    setCategoryId(nextCategoryId);
    if (!product) {
      const nextCat = data.categories.find((c) => c.id === nextCategoryId);
      setSelectedSizes(nextCat?.defaultSizes ?? []);
    }
  };

  const previewCount = createInitial
    ? selectedColors.length * selectedSizes.length
    : 0;
  const totalOpeningPcs = previewCount * Math.max(0, Number(openingQty) || 0);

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
      ...(!product && createInitial
        ? {
            initialColorIds: selectedColors,
            initialSizes: selectedSizes,
            initialStockPerVariant: Math.max(0, Math.floor(Number(openingQty) || 0)),
          }
        : {}),
    });

  return (
    <Modal title={product ? t.editProduct : t.addProduct} onClose={onClose}>
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t.nameEn}>
            <Input
              value={nameEn}
              required
              onChange={(e) => setNameEn(e.target.value)}
            />
          </Field>
          <Field label={t.nameMm}>
            <Input
              value={nameMm}
              required
              onChange={(e) => setNameMm(e.target.value)}
            />
          </Field>
          <Field label={t.category}>
            <Select
              value={categoryId}
              disabled={Boolean(product && product.variantCount > 0)}
              onChange={(e) => handleCategoryChange(e.target.value)}
            >
              {data.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {locale === 'en' ? c.nameEn : c.nameMm}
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
          <div className="flex flex-col justify-end gap-2">
            <label className="flex min-h-9 items-center gap-2 text-sm text-charcoal">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setActive(e.target.checked)}
              />
              {t.active}
            </label>
            <label className="flex min-h-9 items-center gap-2 text-sm text-charcoal">
              <input
                type="checkbox"
                checked={isSet}
                onChange={(e) => setSet(e.target.checked)}
              />
              {t.set}
            </label>
          </div>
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

        {!product && (
          <div className="rounded-lg border border-hairline bg-surface-soft p-4">
            <label className="flex items-start gap-2.5 text-sm font-semibold text-primary">
              <input
                type="checkbox"
                checked={createInitial}
                onChange={(e) => setCreateInitial(e.target.checked)}
                className="mt-1 h-4 w-4"
              />
              <span>
                {t.initialVariantsTitle}
                <span className="mt-0.5 block text-xs font-normal text-steel">
                  {t.initialVariantsHint}
                </span>
              </span>
            </label>

            {createInitial && (
              <div className="mt-4 space-y-4">
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-slate">
                    {t.colorsChoose}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {data.colors.map((c) => {
                      const active = selectedColors.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() =>
                            setSelectedColors((prev) =>
                              prev.includes(c.id)
                                ? prev.filter((id) => id !== c.id)
                                : [...prev, c.id],
                            )
                          }
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition ${
                            active
                              ? 'border-primary bg-primary text-white'
                              : 'border-hairline-strong bg-canvas text-charcoal hover:bg-surface'
                          }`}
                        >
                          <span
                            className="h-3 w-3 rounded-full border border-black/15"
                            style={{ backgroundColor: c.hexCode || '#e5e3df' }}
                          />
                          {c.code}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 text-xs font-semibold text-slate">
                    {t.sizes}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {Array.from(new Set([...defaultSizes, ...selectedSizes])).map(
                      (s) => {
                        const active = selectedSizes.includes(s);
                        return (
                          <button
                            key={s}
                            type="button"
                            onClick={() =>
                              setSelectedSizes((prev) =>
                                prev.includes(s)
                                  ? prev.filter((v) => v !== s)
                                  : [...prev, s],
                              )
                            }
                            className={`rounded-md border px-3 py-1.5 text-xs font-medium transition ${
                              active
                                ? 'border-primary bg-primary text-white'
                                : 'border-hairline-strong bg-canvas text-charcoal hover:bg-surface'
                            }`}
                          >
                            {s}
                          </button>
                        );
                      },
                    )}
                  </div>
                  <div className="mt-2 flex gap-2">
                    <Input
                      value={customSize}
                      onChange={(e) =>
                        setCustomSize(e.target.value.toUpperCase())
                      }
                      placeholder={t.customSize}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const cleaned = customSize.trim().toUpperCase();
                        if (cleaned && !selectedSizes.includes(cleaned)) {
                          setSelectedSizes([...selectedSizes, cleaned]);
                          setCustomSize('');
                        }
                      }}
                      className="min-h-11 rounded-md border border-hairline-strong bg-canvas px-3 text-xs font-medium hover:bg-surface"
                    >
                      {t.addSize}
                    </button>
                  </div>
                </div>

                <Field label={t.openingStockLabel} hint={t.openingStockHint}>
                  <Input
                    type="number"
                    min="0"
                    value={openingQty}
                    onChange={(e) => setOpeningQty(e.target.value)}
                  />
                </Field>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-success/25 bg-tint-mint/50 px-3 py-2 text-xs text-[#0e6b22]">
                  <span>
                    {t.previewSummary}:{' '}
                    <b className="tabular-nums">{previewCount}</b>
                  </span>
                  <span>
                    {t.totalOpeningPcs}:{' '}
                    <b className="tabular-nums">{totalOpeningPcs} pcs</b>
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-hairline-soft pt-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-md border border-hairline-strong px-4 text-sm font-medium text-charcoal hover:bg-surface"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            disabled={
              pending ||
              !nameEn.trim() ||
              !nameMm.trim() ||
              (!product &&
                createInitial &&
                (selectedColors.length === 0 || selectedSizes.length === 0))
            }
            onClick={submit}
            className="min-h-11 rounded-md bg-primary px-5 text-sm font-medium text-white transition hover:bg-primary-hover disabled:opacity-60"
          >
            {pending ? t.saving : t.save}
          </button>
        </div>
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
  const [openingQty, setOpeningQty] = useState('0');
  const toggle = (value: string) =>
    setSizes((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value],
    );

  return (
    <Modal title={`${t.generate} · ${product.nameEn}`} onClose={onClose}>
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
            {Array.from(new Set([...available, ...sizes])).map((value) => (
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
        <Field label={t.openingStockLabel} hint={t.openingStockHint}>
          <Input
            type="number"
            min="0"
            value={openingQty}
            onChange={(e) => setOpeningQty(e.target.value)}
          />
        </Field>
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
              onSave({
                productId: product.id,
                colorIds: colors,
                sizes,
                initialStockPerVariant: Math.max(
                  0,
                  Math.floor(Number(openingQty) || 0),
                ),
              })
            }
            className="min-h-11 rounded-md bg-primary px-4 text-sm text-white disabled:opacity-60"
          >
            {pending ? t.saving : t.save}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function ColorModal({
  locale,
  color,
  pending,
  onClose,
  onSave,
}: ModalProps & {
  color?: StockData['colors'][number] | null;
  onSave: (input: Parameters<typeof createColor>[0]) => void;
}) {
  const t = copy[locale];
  const [code, setCode] = useState(color?.code ?? '');
  const [nameEn, setNameEn] = useState(color?.nameEn ?? '');
  const [nameMm, setNameMm] = useState(color?.nameMm ?? '');
  const [hex, setHex] = useState(color?.hexCode ?? '#0A1530');
  return (
    <Modal title={color ? t.editColor : t.addColor} onClose={onClose}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Code">
          <Input
            value={code}
            maxLength={4}
            placeholder="BLK"
            disabled={color?.code === 'STD'}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
        </Field>
        <Field label="Hex">
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={/^#[0-9A-F]{6}$/i.test(hex) ? hex : '#f0eeec'}
              onChange={(e) => setHex(e.target.value.toUpperCase())}
              className="h-11 w-12 shrink-0 cursor-pointer rounded-md border border-hairline-strong bg-canvas p-1"
            />
            <Input
              value={hex}
              maxLength={7}
              placeholder="#0A1530"
              onChange={(e) => setHex(e.target.value)}
            />
          </div>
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
          disabled={pending || !code.trim() || !nameEn.trim() || !nameMm.trim()}
          onClick={() =>
            onSave({ code, nameEn, nameMm, hexCode: hex.trim() || null })
          }
          className="min-h-11 rounded-md bg-primary px-4 text-sm text-white disabled:opacity-60"
        >
          {pending ? t.saving : t.save}
        </button>
      </div>
    </Modal>
  );
}

function ConfirmDeleteModal({
  locale,
  label,
  description,
  error,
  pending,
  onClose,
  onConfirm,
}: ModalProps & {
  label: string;
  description: string;
  error?: string;
  onConfirm: () => void;
}) {
  const t = copy[locale];
  return (
    <Modal title={t.confirmDeleteTitle} onClose={onClose}>
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-lg border border-error/25 bg-tint-rose/60 p-3.5 text-[#9b1c1c]">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <div className="min-w-0 text-sm">
            <p className="font-semibold">{label}</p>
            <p className="mt-1 text-xs leading-relaxed text-[#7f1d1d]">
              {description}
            </p>
          </div>
        </div>
        {error ? (
          <p className="flex items-center gap-2 rounded-md border border-error/30 bg-tint-rose px-3 py-2 text-xs font-medium text-[#9b1c1c]">
            <AlertTriangle size={14} className="shrink-0" />
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-md border border-hairline-strong px-4 text-sm font-medium text-charcoal hover:bg-surface"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={onConfirm}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md bg-error px-5 text-sm font-medium text-white transition hover:bg-[#c92a2a] disabled:opacity-60"
          >
            <Trash2 size={15} />
            {pending ? t.deleting : t.delete}
          </button>
        </div>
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

  const qtyNum = Math.max(0, Math.floor(Number(quantity) || 0));
  const delta =
    movementType === 'ADJUSTMENT'
      ? qtyNum - row.currentPcs
      : movementType === 'DAMAGED'
        ? -qtyNum
        : qtyNum;
  const nextPcs = row.currentPcs + delta;
  const oldAvg = Number(row.avgUnitCost ?? 0);
  const inputCost = Number(unitCost || 0);
  const previewAvg =
    movementType === 'RESTOCK' && delta > 0
      ? row.currentPcs <= 0
        ? inputCost
        : (row.currentPcs * oldAvg + delta * inputCost) / nextPcs
      : oldAvg;

  const quantityLabel =
    movementType === 'ADJUSTMENT'
      ? t.newQuantity
      : movementType === 'DAMAGED'
        ? t.quantityDamaged
        : t.quantityToAdd;

  const invalid = delta === 0 || nextPcs < 0;

  return (
    <Modal title={`${t.adjust} · ${row.itemCode}`} onClose={onClose}>
      <div className="space-y-4">
        <div className="rounded-lg border border-hairline bg-surface-soft p-3.5">
          <p className="text-sm font-medium text-ink">
            {row.nameEn}
            <span className="mm ml-2 text-xs text-steel">{row.nameMm}</span>
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-steel">
            <span>
              {row.colorCode} · {row.size}
            </span>
            <span>·</span>
            <span>
              {t.currentStock}:{' '}
              <b
                className={`tabular-nums ${
                  row.currentPcs === 0
                    ? 'text-[#9b1c1c]'
                    : row.currentPcs <= 2
                      ? 'text-[#793400]'
                      : 'text-[#0e6b22]'
                }`}
              >
                {row.currentPcs} {t.pcs}
              </b>
            </span>
            {row.avgUnitCost !== undefined && (
              <>
                <span>·</span>
                <span>
                  {t.cost}:{' '}
                  <b className="tabular-nums text-ink">
                    {money(row.avgUnitCost)}
                  </b>
                </span>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => changeMovement('RESTOCK')}
            className={`rounded-lg border p-3 text-left transition ${
              movementType === 'RESTOCK'
                ? 'border-success bg-tint-mint/70 text-[#0e6b22]'
                : 'border-hairline bg-canvas text-charcoal hover:bg-surface'
            }`}
          >
            <p className="text-xs font-semibold">+ {t.restock}</p>
            <p className="mt-1 text-[11px] leading-snug opacity-80">
              {t.restockDesc}
            </p>
          </button>
          <button
            type="button"
            onClick={() => changeMovement('ADJUSTMENT')}
            className={`rounded-lg border p-3 text-left transition ${
              movementType === 'ADJUSTMENT'
                ? 'border-primary bg-primary text-white'
                : 'border-hairline bg-canvas text-charcoal hover:bg-surface'
            }`}
          >
            <p className="text-xs font-semibold">= {t.adjustment}</p>
            <p className="mt-1 text-[11px] leading-snug opacity-80">
              {t.adjustmentDesc}
            </p>
          </button>
          <button
            type="button"
            onClick={() => changeMovement('DAMAGED')}
            className={`rounded-lg border p-3 text-left transition ${
              movementType === 'DAMAGED'
                ? 'border-error bg-tint-rose text-[#9b1c1c]'
                : 'border-hairline bg-canvas text-charcoal hover:bg-surface'
            }`}
          >
            <p className="text-xs font-semibold">− {t.damaged}</p>
            <p className="mt-1 text-[11px] leading-snug opacity-80">
              {t.damagedDesc}
            </p>
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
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
          ) : (
            <Field label={t.note}>
              <Input value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
          )}
        </div>
        {movementType === 'RESTOCK' ? (
          <Field label={t.note}>
            <Input value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        ) : null}

        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-sm ${
            nextPcs < 0
              ? 'border-error/30 bg-tint-rose text-[#9b1c1c]'
              : delta > 0
                ? 'border-success/30 bg-tint-mint/60 text-[#0e6b22]'
                : delta < 0
                  ? 'border-warning/30 bg-tint-peach/60 text-[#793400]'
                  : 'border-hairline bg-surface text-steel'
          }`}
        >
          <span className="inline-flex items-center gap-2 font-medium tabular-nums">
            <span>{row.currentPcs} pcs</span>
            <ArrowRight size={14} />
            <span className="font-semibold">
              {nextPcs} pcs ({delta > 0 ? `+${delta}` : delta})
            </span>
          </span>
          {movementType === 'RESTOCK' && delta > 0 ? (
            <span className="text-xs tabular-nums">
              {t.avgCostAfter}: <b>{money(previewAvg)}</b>
            </span>
          ) : null}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-md border border-hairline-strong px-4 text-sm font-medium text-charcoal hover:bg-surface"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            disabled={pending || invalid}
            onClick={() =>
              onSave({
                variantId: row.variantId,
                movementType,
                qtyChange: qtyNum,
                unitCost: movementType === 'RESTOCK' ? Number(unitCost) : null,
                note,
              })
            }
            className={`min-h-11 rounded-md px-5 text-sm font-medium text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${
              movementType === 'DAMAGED'
                ? 'bg-error hover:bg-[#c92a2a]'
                : movementType === 'RESTOCK'
                  ? 'bg-[#0e6b22] hover:bg-[#0b561b]'
                  : 'bg-primary hover:bg-primary-hover'
            }`}
          >
            {pending ? t.saving : t.save}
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
      <div className="divide-y divide-hairline-soft">
        {items === null ? (
          <p className="py-4 text-sm text-steel">…</p>
        ) : items.length === 0 ? (
          <p className="py-4 text-sm text-steel">{t.noRows}</p>
        ) : (
          items.map((item) => (
            <div key={item.id} className="py-3">
              <div className="flex items-center justify-between text-sm">
                <span className="rounded-sm bg-tint-gray px-2 py-0.5 font-mono text-xs font-medium text-charcoal">
                  {item.movementType}
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums ${
                    item.qtyChange < 0
                      ? 'bg-tint-rose text-[#9b1c1c]'
                      : 'bg-tint-mint text-[#0e6b22]'
                  }`}
                >
                  {item.qtyChange > 0 ? '+' : ''}
                  {item.qtyChange} pcs
                </span>
              </div>
              <p className="mt-1.5 text-xs text-steel">
                {formatDateTime(item.createdAt)}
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
