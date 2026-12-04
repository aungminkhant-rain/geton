'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Check,
  ClipboardCopy,
  PauseCircle,
  PlayCircle,
  Printer,
  ReceiptText,
  Search,
  ShoppingCart,
  Minus,
  Plus,
  Split,
  Trash2,
  X,
} from 'lucide-react';
import { checkoutSale, deleteSale, splitCoatSet } from '@/actions/sales.actions';
import { RefreshButton } from '@/components/shared/refresh-button';
import SaleReturnModal from '@/components/shared/sale-return-modal';
import { cleanNumericInput } from '@/lib/number-input';
import { formatDateOnly, formatDateTime } from '@/lib/format';
import type { PosData, PosSale, PosVariant } from '@/lib/pos-data';

type Props = { data: PosData; locale: 'en' | 'mm' };
type Copy = { [K in keyof typeof text.en]: string };
type Channel = 'WALK_IN' | 'ONLINE';
type PayMethod = 'CASH' | 'KBZPAY' | 'AYAPAY';
type PaymentRow = { method: PayMethod; amount: string };
type CartLine = { variant: PosVariant; pcs: number; price: string };
type HeldLine = { variantId: string; itemCode: string; pcs: number; price: string };
type HeldCart = {
  id: string;
  label: string;
  createdAt: string;
  channel: Channel;
  discount: string;
  delivery: string;
  name: string;
  phone: string;
  address: string;
  cod: boolean;
  payments: PaymentRow[];
  lines: HeldLine[];
};

const text = {
  en: {
    pos: 'POS Sales',
    catalog: 'Catalog',
    recent: 'Recent Sales',
    search: 'Scan ItemCode or search English / Burmese name',
    all: 'All',
    cart: 'Cart',
    empty: 'Your cart is empty.',
    subtotal: 'Subtotal',
    discount: 'Discount / Adjustment',
    delivery: 'Delivery Fee',
    grand: 'Grand Total',
    walkIn: 'Walk-in',
    online: 'Online',
    customer: 'Customer name',
    phone: 'Phone',
    address: 'Delivery address',
    cod: 'COD',
    payments: 'Payments',
    fullCash: 'Full Cash',
    fullKbz: 'Full KBZPay',
    fullAya: 'Full AYAPay',
    addPayment: '+ Split payment',
    add: 'Add',
    checkout: 'Checkout',
    paid: 'Paid',
    partial: 'Partial',
    unpaid: 'Unpaid',
    receipt: 'Receipt',
    print: 'Print 80mm Receipt',
    invoice: 'Invoice',
    items: 'Items',
    pcs: 'Pcs',
    total: 'Total',
    status: 'Status',
    split: 'Split 1 Set',
    low: 'Low',
    out: 'Out',
    noSales: 'No recent sales.',
    holdCart: 'Hold Cart',
    heldCarts: 'Held Carts',
    heldBadge: 'Held Carts',
    holdLabel: 'Hold label',
    holdLabelPlaceholder: 'e.g. Customer at counter',
    hold: 'Hold',
    resume: 'Resume',
    discard: 'Discard',
    heldEmpty: 'No held carts yet. Park a cart to serve the next customer.',
    heldSaved: 'Cart held. You can resume it any time.',
    heldResumed: 'Held cart resumed.',
    heldDiscarded: 'Held cart discarded.',
    heldAdjusted: 'Quantities were adjusted to match current stock.',
    heldSoldOut: 'Some items sold out while parked and were removed.',
    cashReceived: 'Cash Received',
    changeDue: 'Change Due',
    shortfall: 'Short by',
    scanNotFound: 'No exact ItemCode match',
    scanOutOfStock: 'is out of stock',
    scanAdded: 'added to cart',
    copyChat: 'Copy for Messenger / Viber',
    copied: 'Copied!',
    copyFailed: 'Copy failed. Please copy manually.',
    close: 'Close',
    cashier: 'Cashier',
    balanceDue: 'Balance Due',
    thankYou: 'Thank you for shopping with us!',
    codNote: 'COD collect on delivery',
    heldStockWarning: 'Stock changed while this cart was held.',
    requiredHint: 'Customer name and phone are required for unpaid balances.',
    paidInFull: 'Paid in full',
    overpaidError: 'Payments exceed grand total',
    discountError: 'Discount exceeds subtotal',
    busy: 'Processing…',
    deleteSale: 'Delete Sale',
    deleting: 'Deleting…',
    deleteSaleTitle: 'Delete this sale permanently?',
    deleteSaleBody:
      'This restores stock quantities, removes Cash/KBZPay/AYAPay wallet entries for this invoice, and recalculates all account balances automatically.',
    saleDeleted: 'Sale deleted and stock/wallets restored.',
    cancel: 'Cancel',
  },
  mm: {
    pos: 'အရောင်း POS',
    catalog: 'ကုန်ပစ္စည်းများ',
    recent: 'လတ်တလောအရောင်း',
    search: 'ItemCode စကင်ဖတ်ပါ သို့မဟုတ် အင်္ဂလိပ် / မြန်မာအမည် ရှာပါ',
    all: 'အားလုံး',
    cart: 'လှည်း',
    empty: 'လှည်းထဲတွင် ကုန်ပစ္စည်းမရှိပါ။',
    subtotal: 'စုစုပေါင်း',
    discount: 'လျှော့ဈေး / ပြင်ဆင်မှု',
    delivery: 'ပို့ခ',
    grand: 'ကျသင့်ငွေ',
    walkIn: 'ဆိုင်တွင်း',
    online: 'အွန်လိုင်း',
    customer: 'ဝယ်သူအမည်',
    phone: 'ဖုန်း',
    address: 'ပို့ရန်လိပ်စာ',
    cod: 'အိမ်အရောက်ငွေချေ',
    payments: 'ငွေပေးချေမှု',
    fullCash: 'ငွေအပြည့်',
    fullKbz: 'KBZPay အပြည့်',
    fullAya: 'AYAPay အပြည့်',
    addPayment: '+ ခွဲပေးမည်',
    add: 'ထည့်မည်',
    checkout: 'ငွေရှင်းမည်',
    paid: 'ပေးပြီး',
    partial: 'တစ်စိတ်တစ်ပိုင်း',
    unpaid: 'မပေးရသေး',
    receipt: 'ပြေစာ',
    print: '80mm ပြေစာထုတ်မည်',
    invoice: 'ဘောင်ချာ',
    items: 'ပစ္စည်း',
    pcs: 'အရေအတွက်',
    total: 'စုစုပေါင်း',
    status: 'အခြေအနေ',
    split: 'တစ်စုံခွဲမည်',
    low: 'နည်း',
    out: 'ကုန်',
    noSales: 'လတ်တလောအရောင်းမရှိပါ။',
    holdCart: 'လှည်းကို ခဏထားမည်',
    heldCarts: 'ခဏထားသော လှည်းများ',
    heldBadge: 'ခဏထားသော လှည်း',
    holdLabel: 'မှတ်တမ်း အမည်',
    holdLabelPlaceholder: 'ဥပမာ — ကောင်တာရှိ ဝယ်သူ',
    hold: 'ခဏထားမည်',
    resume: 'ပြန်ဖွင့်မည်',
    discard: 'ဖျက်မည်',
    heldEmpty: 'ခဏထားသော လှည်း မရှိသေးပါ။ နောက်ဝယ်သူ ဝန်ဆောင်ရန် လှည်းတစ်ခုကို ခဏထားပါ။',
    heldSaved: 'လှည်းကို ခဏထားပြီးပါပြီ။ အချိန်မရွေး ပြန်ဖွင့်နိုင်ပါသည်။',
    heldResumed: 'ခဏထားသော လှည်းကို ပြန်ဖွင့်ပြီးပါပြီ။',
    heldDiscarded: 'ခဏထားသော လှည်းကို ဖျက်ပြီးပါပြီ။',
    heldAdjusted: 'လက်ရှိ စတော့နှင့် ကိုက်ညီစေရန် အရေအတွက် ချိန်ညှိပြီးပါပြီ။',
    heldSoldOut: 'ခဏထားစဉ် ကုန်သွားသော ပစ္စည်းအချို့ကို ဖယ်ရှားပြီးပါပြီ။',
    cashReceived: 'လက်ခံရရှိသော ငွေ',
    changeDue: 'ပြန်အမ်းရန်',
    shortfall: 'လိုနေသည်',
    scanNotFound: 'ItemCode နှင့် ကိုက်ညီမှု မတွေ့ပါ',
    scanOutOfStock: 'စတော့ ကုန်နေသည်',
    scanAdded: 'လှည်းထဲ ထည့်ပြီးပါပြီ',
    copyChat: 'Messenger / Viber အတွက် ကူးမည်',
    copied: 'ကူးယူပြီးပါပြီ!',
    copyFailed: 'ကူးယူ၍ မရပါ။ ကိုယ်တိုင် ကူးယူပါ။',
    close: 'ပိတ်မည်',
    cashier: 'ငွေကိုင်',
    balanceDue: 'ကျန်ငွေ',
    thankYou: 'ကျွန်ုပ်တို့တွင် ဝယ်ယူသည့်အတွက် ကျေးဇူးတင်ပါသည်!',
    codNote: 'အိမ်အရောက် ငွေချေရမည်',
    heldStockWarning: 'ဤလှည်းကို ခဏထားစဉ် စတော့ ပြောင်းလဲသွားပါသည်။',
    requiredHint: 'ငွေမပြည့်သေးပါက ဝယ်သူအမည်နှင့် ဖုန်း လိုအပ်ပါသည်။',
    paidInFull: 'ငွေအပြည့်ရှင်းပြီး',
    overpaidError: 'ပေးငွေသည် ကျသင့်ငွေထက် ကျော်လွန်နေသည်',
    discountError: 'လျှော့ဈေးသည် စုစုပေါင်းထက် ကျော်လွန်နေသည်',
    busy: 'လုပ်ဆောင်နေသည်…',
    deleteSale: 'အရောင်းဖျက်မည်',
    deleting: 'ဖျက်နေသည်…',
    deleteSaleTitle: 'ဤအရောင်းကို အပြီးဖျက်မည်လား?',
    deleteSaleBody:
      'စတော့အရေအတွက်ကို ပြန်ထည့်ပေးမည်၊ Cash/KBZPay/AYAPay ငွေစာရင်းမှ ဖယ်ရှားပေးမည်ဖြစ်ပြီး လက်ကျန်ငွေအားလုံးကို အလိုအလျောက် ပြန်တွက်ပေးပါမည်။',
    saleDeleted: 'အရောင်းဖျက်ပြီး စတော့နှင့် ငွေစာရင်း ပြန်လည်ပြင်ဆင်ပြီးပါပြီ။',
    cancel: 'မလုပ်တော့ပါ',
  },
} as const;

function money(value: string | number): string {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number)) return '0 Ks';
  return `${number.toLocaleString('en-US', { maximumFractionDigits: 2 })} Ks`;
}

function storageKey(branchId: string): string {
  return `geton:pos:held:${branchId}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseHeld(raw: string | null): HeldCart[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((entry): HeldCart[] => {
      if (!isRecord(entry)) return [];
      if (typeof entry.id !== 'string' || typeof entry.createdAt !== 'string') return [];
      if (!Array.isArray(entry.lines)) return [];
      const lines = entry.lines.flatMap((line): HeldLine[] => {
        if (!isRecord(line)) return [];
        if (
          typeof line.variantId !== 'string' ||
          typeof line.itemCode !== 'string' ||
          typeof line.pcs !== 'number' ||
          typeof line.price !== 'string'
        ) {
          return [];
        }
        return [{ variantId: line.variantId, itemCode: line.itemCode, pcs: line.pcs, price: line.price }];
      });
      const payments: PaymentRow[] = Array.isArray(entry.payments)
        ? entry.payments.flatMap((payment): PaymentRow[] => {
            if (!isRecord(payment)) return [];
            const method = payment.method;
            if (method !== 'CASH' && method !== 'KBZPAY' && method !== 'AYAPAY') return [];
            return [{ method, amount: typeof payment.amount === 'string' ? payment.amount : '0' }];
          })
        : [{ method: 'CASH', amount: '0' }];
      return [
        {
          id: entry.id,
          label: typeof entry.label === 'string' ? entry.label : '',
          createdAt: entry.createdAt,
          channel: entry.channel === 'ONLINE' ? 'ONLINE' : 'WALK_IN',
          discount: typeof entry.discount === 'string' ? entry.discount : '0',
          delivery: typeof entry.delivery === 'string' ? entry.delivery : '0',
          name: typeof entry.name === 'string' ? entry.name : '',
          phone: typeof entry.phone === 'string' ? entry.phone : '',
          address: typeof entry.address === 'string' ? entry.address : '',
          cod: entry.cod === true,
          payments: payments.length > 0 ? payments : [{ method: 'CASH', amount: '0' }],
          lines,
        },
      ];
    });
  } catch {
    return [];
  }
}

async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Fall through to the legacy path.
  }
  try {
    const area = document.createElement('textarea');
    area.value = value;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

function buildChatText(
  sale: PosSale,
  branch: { name: string; address: string; phone: string },
  locale: 'en' | 'mm',
): string {
  const t = text[locale];
  const lines: string[] = [];
  lines.push(branch.name);
  if (branch.phone) lines.push(branch.phone);
  if (branch.address) lines.push(branch.address);
  lines.push(`${t.invoice}: ${sale.invoiceNo}`);
  lines.push(new Date(sale.saleDate).toLocaleString(locale === 'mm' ? 'en-GB' : 'en-US'));
  lines.push('--------------------------------');
  for (const line of sale.lines) {
    lines.push(`${line.itemCode} · ${line.nameEn}`);
    lines.push(`  ${line.pcs} × ${money(line.actualUnitPrice)} = ${money(line.lineTotal)}`);
  }
  lines.push('--------------------------------');
  lines.push(`${t.subtotal}: ${money(sale.subtotal)}`);
  if (Number(sale.discount) > 0) lines.push(`${t.discount}: -${money(sale.discount)}`);
  if (Number(sale.deliveryFee) > 0) lines.push(`${t.delivery}: ${money(sale.deliveryFee)}`);
  lines.push(`${t.grand}: ${money(sale.grandTotal)}`);
  lines.push(`${t.paid}: ${money(sale.paidAmount)}`);
  if (Number(sale.balanceDue) > 0) lines.push(`${t.balanceDue}: ${money(sale.balanceDue)}`);
  if (sale.isCod) lines.push(t.codNote);
  if (sale.deliveryAddress) lines.push(`${t.address}: ${sale.deliveryAddress}`);
  if (sale.customerName) lines.push(`${t.customer}: ${sale.customerName}`);
  if (sale.customerPhone) lines.push(`${t.phone}: ${sale.customerPhone}`);
  lines.push('--------------------------------');
  lines.push(t.thankYou);
  return lines.join('\n');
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
      className={`h-11 min-w-0 w-full rounded-md border border-hairline-strong bg-canvas px-3 text-sm text-ink outline-none focus:border-accent focus:ring-1 focus:ring-accent ${className}`}
    />
  );
}

function Modal({ children, onClose, label }: { children: React.ReactNode; onClose: () => void; label: string }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-primary/35 backdrop-blur-[1px] sm:items-center sm:p-4">
      <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-xl bg-canvas p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-lg sm:pb-5">
        <div className="mb-3 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            aria-label={label}
            className="min-h-11 min-w-11 rounded-md px-3 text-xl leading-none text-steel hover:bg-surface"
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

type Toast = { id: number; message: string; tone: 'mint' | 'peach' | 'rose' };

export function PosClient({ data, locale }: Props) {
  const router = useRouter();
  const t = text[locale];
  const [tab, setTab] = useState<'catalog' | 'recent'>('catalog');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [color, setColor] = useState('');
  const [size, setSize] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [channel, setChannel] = useState<Channel>('WALK_IN');
  const [discount, setDiscount] = useState('0');
  const [delivery, setDelivery] = useState('0');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [cod, setCod] = useState(false);
  const [payments, setPayments] = useState<PaymentRow[]>([{ method: 'CASH', amount: '0' }]);
  const [cashReceived, setCashReceived] = useState('');
  const [receipt, setReceipt] = useState<PosSale | null>(null);
  const [returnSale, setReturnSale] = useState<PosSale | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [held, setHeld] = useState<HeldCart[]>([]);
  const [heldOpen, setHeldOpen] = useState(false);
  const [holdOpen, setHoldOpen] = useState(false);
  const [holdLabel, setHoldLabel] = useState('');
  const [splitPending, startSplit] = useTransition();

  const searchRef = useRef<HTMLInputElement>(null);
  const cartRef = useRef<HTMLDivElement>(null);
  const submitLock = useRef(false);
  const splitLock = useRef(false);
  const heldKey = storageKey(data.branch.id);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      searchRef.current?.focus();
    }
  }, []);

  const notify = (message: string, tone: Toast['tone'] = 'mint') => {
    setToast({ id: Date.now(), message, tone });
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setHeld(parseHeld(window.localStorage.getItem(heldKey)));
  }, [heldKey]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const persistHeld = (next: HeldCart[]) => {
    setHeld(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(heldKey, JSON.stringify(next));
    }
  };

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable === true;

      if (event.key === '/' && !typing) {
        event.preventDefault();
        setTab('catalog');
        searchRef.current?.focus();
        searchRef.current?.select();
        return;
      }
      if (event.key === 'Escape') {
        if (receipt) setReceipt(null);
        else if (returnSale) setReturnSale(null);
        else if (holdOpen) setHoldOpen(false);
        else if (heldOpen) setHeldOpen(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [receipt, returnSale, holdOpen, heldOpen]);

  const rows = useMemo(
    () =>
      data.variants.filter((row) => {
        const q = query.toLowerCase();
        return (
          (!q || [row.itemCode, row.nameEn, row.nameMm].some((value) => value.toLowerCase().includes(q))) &&
          (!category || row.categoryCode === category) &&
          (!color || row.colorCode === color) &&
          (!size || row.size === size)
        );
      }),
    [data.variants, query, category, color, size],
  );

  const subtotal = cart.reduce((sum, line) => sum + Number(line.price) * line.pcs, 0);
  const grand = Math.max(0, subtotal - Number(discount) + (channel === 'ONLINE' ? Number(delivery) : 0));
  const paid = payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const cashPortion = payments.filter((payment) => payment.method === 'CASH').reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const cashTendered = Number(cashReceived || 0);
  const changeDue = cashPortion > 0 && cashReceived.trim() !== '' ? cashTendered - cashPortion : 0;

  const add = (variant: PosVariant) => {
    if (variant.currentPcs <= 0) {
      notify(`${variant.itemCode} · ${t.scanOutOfStock}`, 'peach');
      return;
    }
    setCart((current) => {
      const found = current.find((line) => line.variant.variantId === variant.variantId);
      if (found) {
        if (found.pcs >= variant.currentPcs) {
          notify(`${variant.itemCode} · ${t.low} (${variant.currentPcs} ${t.pcs})`, 'peach');
          return current;
        }
        return current.map((line) =>
          line.variant.variantId === variant.variantId
            ? { ...line, pcs: Math.min(variant.currentPcs, line.pcs + 1) }
            : line,
        );
      }
      return [...current, { variant, pcs: 1, price: variant.defaultSellPrice }];
    });
  };

  const handleScan = () => {
    const term = query.trim();
    if (!term) return;
    const exact = data.variants.find((row) => row.itemCode.toLowerCase() === term.toLowerCase());
    if (!exact) {
      notify(`${t.scanNotFound}: ${term}`, 'rose');
      return;
    }
    if (exact.currentPcs <= 0) {
      notify(`${exact.itemCode} · ${t.scanOutOfStock}`, 'peach');
      setQuery('');
      window.requestAnimationFrame(() => searchRef.current?.focus());
      return;
    }
    add(exact);
    notify(`${exact.itemCode} ${t.scanAdded}`, 'mint');
    setQuery('');
    window.requestAnimationFrame(() => searchRef.current?.focus());
  };

  const resetDraft = () => {
    setCart([]);
    setDiscount('0');
    setDelivery('0');
    setName('');
    setPhone('');
    setAddress('');
    setCod(false);
    setPayments([{ method: 'CASH', amount: '0' }]);
    setCashReceived('');
  };

  const saveHeld = () => {
    if (cart.length === 0) {
      notify(t.empty, 'peach');
      return;
    }
    const entry: HeldCart = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      label: holdLabel.trim(),
      createdAt: new Date().toISOString(),
      channel,
      discount,
      delivery,
      name,
      phone,
      address,
      cod,
      payments,
      lines: cart.map((line) => ({
        variantId: line.variant.variantId,
        itemCode: line.variant.itemCode,
        pcs: line.pcs,
        price: line.price,
      })),
    };
    persistHeld([entry, ...held]);
    resetDraft();
    setHoldOpen(false);
    setHoldLabel('');
    notify(t.heldSaved, 'mint');
  };

  const resumeHeld = (entry: HeldCart) => {
    let adjusted = false;
    let soldOut = false;
    const lines: CartLine[] = [];
    for (const line of entry.lines) {
      const live = data.variants.find(
        (variant) => variant.variantId === line.variantId || variant.itemCode === line.itemCode,
      );
      if (!live || live.currentPcs <= 0) {
        soldOut = true;
        continue;
      }
      const pcs = Math.min(line.pcs, live.currentPcs);
      if (pcs !== line.pcs) adjusted = true;
      lines.push({ variant: live, pcs, price: line.price });
    }
    setCart(lines);
    setChannel(entry.channel);
    setDiscount(entry.discount);
    setDelivery(entry.delivery);
    setName(entry.name);
    setPhone(entry.phone);
    setAddress(entry.address);
    setCod(entry.cod);
    setPayments(entry.payments);
    setCashReceived('');
    persistHeld(held.filter((row) => row.id !== entry.id));
    setHeldOpen(false);
    setTab('catalog');
    const notes: string[] = [t.heldResumed];
    if (soldOut) notes.push(t.heldSoldOut);
    if (adjusted) notes.push(t.heldAdjusted);
    notify(notes.join(' '), soldOut ? 'peach' : adjusted ? 'peach' : 'mint');
    window.requestAnimationFrame(() => searchRef.current?.focus());
  };

  const discardHeld = (id: string) => {
    persistHeld(held.filter((row) => row.id !== id));
    notify(t.heldDiscarded, 'mint');
  };

  const submit = async () => {
    if (submitLock.current || busy || cart.length === 0) return;
    submitLock.current = true;
    setBusy(true);
    setError('');
    try {
      const res = await checkoutSale({
        channel,
        lines: cart.map((line) => ({
          variantId: line.variant.variantId,
          pcs: line.pcs,
          actualUnitPrice: Number(line.price),
        })),
        discount: Number(discount),
        deliveryFee: channel === 'ONLINE' ? Number(delivery) : 0,
        payments: payments
          .filter((payment) => Number(payment.amount) > 0)
          .map((payment) => ({ method: payment.method, amount: Number(payment.amount) })),
        customerName: name,
        customerPhone: phone,
        customerAddress: address,
        isCod: cod,
      });
      if (!res.ok || !res.data) {
        setError(!res.ok ? res.error : 'Checkout failed');
        return;
      }
      const result = res.data;
      const methods = payments
        .filter((payment) => Number(payment.amount) > 0)
        .map((payment) => payment.method);
      setReceipt({
        id: result.saleId,
        invoiceNo: result.invoiceNo,
        saleDate: new Date().toISOString(),
        items: cart.length,
        pcs: cart.reduce((sum, line) => sum + line.pcs, 0),
        subtotal: String(subtotal),
        discount: String(Number(discount) || 0),
        deliveryFee: String(channel === 'ONLINE' ? Number(delivery) || 0 : 0),
        grandTotal: String(grand),
        paidAmount: String(paid),
        balanceDue: String(Math.max(0, grand - paid)),
        paymentStatus: paid >= grand ? 'PAID' : paid > 0 ? 'PARTIAL' : 'UNPAID',
        paymentMethods: methods,
        isCod: cod && channel === 'ONLINE',
        customerName: name || undefined,
        customerPhone: phone || undefined,
        deliveryAddress: address || undefined,
        cashTendered:
          cashPortion > 0 && cashReceived.trim() !== '' ? String(cashTendered) : undefined,
        changeDue: cashPortion > 0 && cashReceived.trim() !== '' ? String(changeDue) : undefined,
        lines: cart.map((line) => ({
          variantId: line.variant.variantId,
          nameEn: line.variant.nameEn,
          nameMm: line.variant.nameMm,
          itemCode: line.variant.itemCode,
          pcs: line.pcs,
          actualUnitPrice: line.price,
          lineTotal: String(Number(line.price) * line.pcs),
        })),
      });
      resetDraft();
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Checkout failed');
    } finally {
      submitLock.current = false;
      setBusy(false);
    }
  };

  const split = (variant: PosVariant) => {
    if (splitLock.current || splitPending) return;
    splitLock.current = true;
    startSplit(() => {
      splitCoatSet({ variantId: variant.variantId, pcs: 1 })
        .then((res) => {
          if (!res.ok) {
            setError(res.error);
            return;
          }
          notify(`${variant.itemCode} · ${t.split}`, 'mint');
          router.refresh();
        })
        .catch((reason: unknown) =>
          setError(reason instanceof Error ? reason.message : 'Split failed'),
        )
        .finally(() => {
          splitLock.current = false;
        });
    });
  };

  const toastTone =
    toast?.tone === 'rose'
      ? 'border-tint-rose bg-tint-rose text-[#9b1c1c]'
      : toast?.tone === 'peach'
        ? 'border-tint-peach bg-tint-peach text-[#793400]'
        : 'border-tint-mint bg-tint-mint text-[#0e6b22]';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-steel">{locale === 'en' ? 'Counter workspace' : 'ကောင်တာလုပ်ငန်းခွင်'}</p>
          <h1 className="font-display mt-1 text-2xl font-bold leading-relaxed text-primary sm:text-3xl">{t.pos}</h1>
          <p className="mt-1 text-xs text-steel">
            {t.cashier}: {data.cashierName} · {data.branch.name}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RefreshButton locale={locale} compact />
          <button
            type="button"
            onClick={() => setHeldOpen(true)}
            className="inline-flex min-h-11 items-center gap-2 rounded-md border border-hairline-strong bg-canvas px-3 text-sm font-medium text-charcoal hover:bg-surface"
          >
            <PlayCircle size={16} />
            {t.heldCarts}
            <span className="rounded-full bg-primary px-2 py-0.5 text-xs tabular-nums text-white">
              {held.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (cart.length === 0) {
                notify(t.empty, 'peach');
                return;
              }
              setHoldLabel('');
              setHoldOpen(true);
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-md border border-hairline-strong bg-canvas px-3 text-sm font-medium text-charcoal hover:bg-surface"
          >
            <PauseCircle size={16} />
            {t.holdCart}
          </button>
          <div className="flex gap-1 border-b border-hairline">
            <button
              type="button"
              onClick={() => setTab('catalog')}
              className={`min-h-11 border-b-2 px-3 text-sm ${
                tab === 'catalog' ? 'border-primary text-primary' : 'border-transparent text-steel'
              }`}
            >
              {t.catalog}
            </button>
            <button
              type="button"
              onClick={() => setTab('recent')}
              className={`min-h-11 border-b-2 px-3 text-sm ${
                tab === 'recent' ? 'border-primary text-primary' : 'border-transparent text-steel'
              }`}
            >
              {t.recent}
            </button>
          </div>
        </div>
      </div>

      {error ? (
        <p className="rounded-md border border-tint-rose bg-tint-rose px-3 py-2 text-sm text-[#9b1c1c]">
          {error}
        </p>
      ) : null}

      {toast ? (
        <div
          role="status"
          className={`fixed left-1/2 top-4 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-md border px-4 py-3 text-sm shadow-sm ${toastTone}`}
        >
          {toast.message}
        </div>
      ) : null}

      {tab === 'recent' ? (
        <RecentSales data={data} locale={locale} onReceipt={setReceipt} />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
          <section className="min-w-0 space-y-3">
            <div className="ui-card p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-3 text-steel" size={18} />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      handleScan();
                    }
                  }}
                  placeholder={t.search}
                  aria-label={t.search}
                  className="h-11 w-full rounded-md border border-hairline-strong bg-canvas pl-10 pr-3 text-sm text-ink outline-none focus:border-accent focus:ring-1 focus:ring-accent"
                />
              </div>
              <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setCategory('')}
                  className={`min-h-9 whitespace-nowrap rounded-full border px-3 text-xs ${
                    !category ? 'bg-primary text-white' : 'border-hairline text-charcoal'
                  }`}
                >
                  {t.all}
                </button>
                {data.categories.map((item) => (
                  <button
                    type="button"
                    key={item.code}
                    onClick={() => setCategory(item.code)}
                    className={`min-h-9 whitespace-nowrap rounded-full border px-3 text-xs ${
                      category === item.code ? 'bg-primary text-white' : 'border-hairline text-charcoal'
                    }`}
                  >
                    {locale === 'en' ? item.nameEn : item.nameMm}
                  </button>
                ))}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <select
                  value={color}
                  onChange={(event) => setColor(event.target.value)}
                  className="h-10 min-w-0 rounded-md border border-hairline-strong bg-canvas px-2 text-xs text-charcoal"
                >
                  <option value="">{t.all}</option>
                  {data.colors.map((item) => (
                    <option key={item.code} value={item.code}>
                      {locale === 'en' ? item.nameEn : item.nameMm}
                    </option>
                  ))}
                </select>
                <select
                  value={size}
                  onChange={(event) => setSize(event.target.value)}
                  className="h-10 min-w-0 rounded-md border border-hairline-strong bg-canvas px-2 text-xs text-charcoal"
                >
                  <option value="">{t.all}</option>
                  {data.sizes.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {rows.map((row) => (
                <div
                  key={row.variantId}
                  className={`ui-card-interactive flex min-w-0 flex-col justify-between p-4 ${
                    row.currentPcs === 0 ? 'border-error/25 bg-tint-rose/15 opacity-75' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="max-w-full truncate rounded-sm bg-tint-gray px-2 py-0.5 font-mono text-xs text-charcoal">
                        {row.itemCode}
                      </span>
                      <span
                        className={`whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums ${
                          row.currentPcs === 0
                            ? 'badge-danger'
                            : row.currentPcs <= 2
                              ? 'badge-warn'
                              : 'badge-safe'
                        }`}
                      >
                        {row.currentPcs === 0 ? t.out : row.currentPcs <= 2 ? `${row.currentPcs} · ${t.low}` : `${row.currentPcs} ${t.pcs}`}
                      </span>
                    </div>
                    <p className="mt-3 text-sm font-semibold leading-relaxed text-ink">{row.nameEn}</p>
                    <p className="mm text-xs leading-relaxed text-steel">{row.nameMm}</p>
                    <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                      <span className="rounded-sm bg-surface px-2 py-0.5 text-slate">
                        {row.colorCode} · {row.size}
                      </span>
                      <span className="text-sm font-semibold tabular-nums text-primary">
                        {money(row.defaultSellPrice)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-3.5 flex gap-2">
                    <button
                      type="button"
                      disabled={row.currentPcs === 0}
                      onClick={() => add(row)}
                      className="min-h-11 flex-1 rounded-md bg-primary text-sm font-medium text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-hairline disabled:text-steel"
                    >
                      {t.add}
                    </button>
                    {row.canSplit ? (
                      <button
                        type="button"
                        disabled={splitPending || row.currentPcs === 0}
                        onClick={() => split(row)}
                        className="inline-flex min-h-11 items-center gap-1 rounded-md border border-hairline-strong bg-canvas px-2.5 text-xs font-medium text-charcoal transition hover:bg-surface disabled:border-hairline disabled:text-steel"
                      >
                        <Split size={15} />
                        {t.split}
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
            {rows.length === 0 ? (
              <p className="rounded-lg border border-hairline bg-canvas p-8 text-center text-sm text-steel">
                {locale === 'en' ? 'No items match this search.' : 'ဤရှာဖွေမှုနှင့် ကိုက်ညီသော ပစ္စည်းမရှိပါ။'}
              </p>
            ) : null}
          </section>

          <div ref={cartRef} className="scroll-mt-20">
            <CartPanel
              t={t}
              cart={cart}
              setCart={setCart}
              channel={channel}
              setChannel={setChannel}
              discount={discount}
              setDiscount={setDiscount}
              delivery={delivery}
              setDelivery={setDelivery}
              name={name}
              setName={setName}
              phone={phone}
              setPhone={setPhone}
              address={address}
              setAddress={setAddress}
              cod={cod}
              setCod={setCod}
              payments={payments}
              setPayments={setPayments}
              cashReceived={cashReceived}
              setCashReceived={setCashReceived}
              cashPortion={cashPortion}
              changeDue={changeDue}
              subtotal={subtotal}
              grand={grand}
              paid={paid}
              busy={busy}
              submit={submit}
            />
          </div>
        </div>
      )}

      {tab === 'catalog' && cart.length > 0 ? (
        <div className="app-chrome fixed inset-x-3 bottom-[calc(4.4rem+env(safe-area-inset-bottom))] z-10 lg:hidden">
          <button
            type="button"
            onClick={() =>
              cartRef.current?.scrollIntoView({
                behavior: 'smooth',
                block: 'start',
              })
            }
            className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-white shadow-[0_8px_24px_rgba(10,21,48,0.28)] active:scale-[0.99]"
          >
            <span className="inline-flex items-center gap-2">
              <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-white/20 px-1.5 text-xs font-semibold tabular-nums">
                {cart.reduce((sum, line) => sum + line.pcs, 0)}
              </span>
              <span>{t.cart}</span>
            </span>
            <span className="inline-flex items-center gap-2 font-semibold tabular-nums">
              {money(grand)}
              <span className="rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-primary">
                {t.checkout}
              </span>
            </span>
          </button>
        </div>
      ) : null}

      {receipt ? (
        <ReceiptModal
          sale={receipt}
          branch={data.branch}
          cashier={data.cashierName}
          canDelete={data.role === 'OWNER'}
          t={t}
          locale={locale}
          onClose={() => setReceipt(null)}
          onReturn={() => {
            setReceipt(null);
            setReturnSale(receipt);
          }}
          onDeleted={() => {
            setReceipt(null);
            notify(t.saleDeleted, 'mint');
            router.refresh();
          }}
          onCopied={() => notify(t.copied, 'mint')}
          onCopyFailed={() => notify(t.copyFailed, 'rose')}
        />
      ) : null}

      {returnSale ? (
        <SaleReturnModal
          sale={{
            ...returnSale,
            items: returnSale.lines.map((line) => ({
              variantId: line.variantId,
              itemCode: line.itemCode,
              nameEn: line.nameEn,
              pcs: line.pcs,
              actualUnitPrice: line.actualUnitPrice,
            })),
          }}
          variants={data.variants.map((row) => ({
            variantId: row.variantId,
            itemCode: row.itemCode,
            nameEn: row.nameEn,
            currentPcs: row.currentPcs,
            defaultPrice: row.defaultSellPrice,
          }))}
          locale={locale}
          onClose={() => {
            setReturnSale(null);
            router.refresh();
          }}
        />
      ) : null}

      {heldOpen ? (
        <Modal onClose={() => setHeldOpen(false)} label={t.close}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold leading-relaxed text-primary">{t.heldCarts}</h2>
              <p className="mt-1 text-sm text-steel">
                {held.length} {t.heldBadge}
              </p>
            </div>
            <span className="rounded-full bg-primary px-2 py-0.5 text-xs tabular-nums text-white">
              {held.length}
            </span>
          </div>
          <div className="mt-4 space-y-3">
            {held.length === 0 ? (
              <p className="rounded-md border border-hairline bg-surface p-6 text-center text-sm text-steel">
                {t.heldEmpty}
              </p>
            ) : (
              held.map((entry) => {
                const heldTotal = entry.lines.reduce((sum, line) => sum + Number(line.price) * line.pcs, 0);
                return (
                  <div key={entry.id} className="rounded-lg border border-hairline bg-canvas p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">
                          {entry.label || new Date(entry.createdAt).toLocaleString()}
                        </p>
                        <p className="mt-1 text-xs text-steel">
                          {entry.lines.reduce((sum, line) => sum + line.pcs, 0)} {t.pcs} ·{' '}
                          <span className="tabular-nums">{money(heldTotal)}</span> ·{' '}
                          {entry.channel === 'ONLINE' ? t.online : t.walkIn}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => resumeHeld(entry)}
                          className="min-h-11 rounded-md bg-primary px-3 text-xs font-medium text-white"
                        >
                          {t.resume}
                        </button>
                        <button
                          type="button"
                          onClick={() => discardHeld(entry.id)}
                          className="min-h-11 rounded-md border border-error/30 bg-tint-rose/60 px-3 text-xs font-medium text-[#9b1c1c] hover:bg-tint-rose"
                        >
                          {t.discard}
                        </button>
                      </div>
                    </div>
                    <p className="mt-2 truncate text-xs text-steel">
                      {entry.lines.map((line) => `${line.itemCode} ×${line.pcs}`).join(', ')}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </Modal>
      ) : null}

      {holdOpen ? (
        <Modal onClose={() => setHoldOpen(false)} label={t.close}>
          <h2 className="text-xl font-semibold leading-relaxed text-primary">{t.holdCart}</h2>
          <p className="mt-1 text-sm text-steel">
            {cart.reduce((sum, line) => sum + line.pcs, 0)} {t.pcs} ·{' '}
            <span className="tabular-nums">{money(grand)}</span>
          </p>
          <label className="mt-4 block text-xs font-medium text-steel">
            {t.holdLabel}
            <Input
              value={holdLabel}
              onChange={(event) => setHoldLabel(event.target.value)}
              placeholder={t.holdLabelPlaceholder}
              maxLength={120}
              autoFocus
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  saveHeld();
                }
              }}
            />
          </label>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => setHoldOpen(false)}
              className="min-h-11 flex-1 rounded-md border border-hairline-strong text-sm font-medium text-charcoal hover:bg-surface"
            >
              {t.close}
            </button>
            <button
              type="button"
              onClick={saveHeld}
              className="min-h-11 flex-1 rounded-md bg-primary text-sm font-medium text-white"
            >
              {t.hold}
            </button>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

type CartProps = {
  t: Copy;
  cart: CartLine[];
  setCart: React.Dispatch<React.SetStateAction<CartLine[]>>;
  channel: Channel;
  setChannel: (value: Channel) => void;
  discount: string;
  setDiscount: (value: string) => void;
  delivery: string;
  setDelivery: (value: string) => void;
  name: string;
  setName: (value: string) => void;
  phone: string;
  setPhone: (value: string) => void;
  address: string;
  setAddress: (value: string) => void;
  cod: boolean;
  setCod: (value: boolean) => void;
  payments: PaymentRow[];
  setPayments: React.Dispatch<React.SetStateAction<PaymentRow[]>>;
  cashReceived: string;
  setCashReceived: (value: string) => void;
  cashPortion: number;
  changeDue: number;
  subtotal: number;
  grand: number;
  paid: number;
  busy: boolean;
  submit: () => Promise<void>;
};

function CartPanel({
  t,
  cart,
  setCart,
  channel,
  setChannel,
  discount,
  setDiscount,
  delivery,
  setDelivery,
  name,
  setName,
  phone,
  setPhone,
  address,
  setAddress,
  cod,
  setCod,
  payments,
  setPayments,
  cashReceived,
  setCashReceived,
  cashPortion,
  changeDue,
  subtotal,
  grand,
  paid,
  busy,
  submit,
}: CartProps) {
  const update = (id: string, pcs: number) =>
    setCart((lines) =>
      lines
        .map((line) =>
          line.variant.variantId === id
            ? { ...line, pcs: Math.max(0, Math.min(line.variant.currentPcs, pcs)) }
            : line,
        )
        .filter((line) => line.pcs > 0),
    );

  return (
    <section className="ui-card min-w-0 bg-canvas p-4 lg:sticky lg:top-20 lg:h-fit">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-primary">
          <ShoppingCart className="mr-2 inline" size={18} />
          {t.cart}
        </h2>
        <span className="text-sm text-steel">
          {cart.reduce((sum, line) => sum + line.pcs, 0)} {t.pcs}
        </span>
      </div>
      <div className="my-4 max-h-64 space-y-3 overflow-y-auto">
        {cart.length === 0 ? (
          <p className="py-6 text-center text-sm text-steel">{t.empty}</p>
        ) : (
          cart.map((line) => (
            <div key={line.variant.variantId} className="rounded-md border border-hairline bg-canvas p-3">
              <div className="flex justify-between gap-2">
                <span className="min-w-0 truncate text-sm font-medium">{line.variant.nameEn}</span>
                <button
                  type="button"
                  onClick={() => update(line.variant.variantId, 0)}
                  aria-label="Remove"
                  className="min-h-11 min-w-11 shrink-0 text-steel"
                >
                  <Trash2 size={15} />
                </button>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => update(line.variant.variantId, line.pcs - 1)}
                  className="min-h-11 min-w-11 rounded-md border border-hairline"
                  aria-label="Decrease"
                >
                  <Minus size={14} className="mx-auto" />
                </button>
                <span className="w-6 text-center text-sm tabular-nums">{line.pcs}</span>
                <button
                  type="button"
                  onClick={() => update(line.variant.variantId, line.pcs + 1)}
                  className="min-h-11 min-w-11 rounded-md border border-hairline"
                  aria-label="Increase"
                >
                  <Plus size={14} className="mx-auto" />
                </button>
                <Input
                  value={line.price}
                  onChange={(event) =>
                    setCart((lines) =>
                      lines.map((item) =>
                        item.variant.variantId === line.variant.variantId
                          ? { ...item, price: event.target.value }
                          : item,
                      ),
                    )
                  }
                  type="number"
                  min="0"
                  inputMode="decimal"
                  aria-label="Unit price"
                />
              </div>
            </div>
          ))
        )}
      </div>

      <div className="mb-3 flex gap-1">
        <button
          type="button"
          onClick={() => setChannel('WALK_IN')}
          className={`min-h-11 flex-1 rounded-md px-2 text-sm ${
            channel === 'WALK_IN' ? 'bg-primary text-white' : 'bg-canvas text-charcoal'
          }`}
        >
          {t.walkIn}
        </button>
        <button
          type="button"
          onClick={() => setChannel('ONLINE')}
          className={`min-h-11 flex-1 rounded-md px-2 text-sm ${
            channel === 'ONLINE' ? 'bg-primary text-white' : 'bg-canvas text-charcoal'
          }`}
        >
          {t.online}
        </button>
      </div>

      {channel === 'ONLINE' ? (
        <div className="space-y-2">
          <Input value={name} onChange={(event) => setName(event.target.value)} placeholder={t.customer} />
          <Input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder={t.phone} inputMode="tel" />
          <Input value={address} onChange={(event) => setAddress(event.target.value)} placeholder={t.address} />
          <label className="flex min-h-11 items-center gap-2 text-sm text-charcoal">
            <input
              type="checkbox"
              checked={cod}
              onChange={(event) => {
                const nextCod = event.target.checked;
                setCod(nextCod);
                if (nextCod) {
                  setPayments([{ method: 'CASH', amount: '0' }]);
                }
              }}
              className="h-5 w-5"
            />
            {t.cod}
          </label>
        </div>
      ) : cart.length > 0 && paid < grand ? (
        <div className="space-y-2 rounded-md border border-hairline bg-canvas p-3">
          <p className="text-xs text-steel">{t.requiredHint}</p>
          <Input value={name} onChange={(event) => setName(event.target.value)} placeholder={t.customer} />
          <Input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder={t.phone} inputMode="tel" />
        </div>
      ) : null}

      <div className="mt-4 space-y-2">
        <div className="flex justify-between text-sm">
          <span>{t.subtotal}</span>
          <span className="tabular-nums">{money(subtotal)}</span>
        </div>
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="shrink-0">{t.discount}</span>
          <Input value={discount} onChange={(event) => setDiscount(event.target.value)} type="number" min="0" inputMode="decimal" />
        </div>
        {channel === 'ONLINE' ? (
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="shrink-0">{t.delivery}</span>
            <Input value={delivery} onChange={(event) => setDelivery(event.target.value)} type="number" min="0" inputMode="decimal" />
          </div>
        ) : null}
        <div className="flex justify-between border-t border-hairline pt-3 font-semibold">
          <span>{t.grand}</span>
          <span className="tabular-nums">{money(grand)}</span>
        </div>
      </div>

      <div className="mt-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium">{t.payments}</p>
          {payments.length < 3 ? (
            <button
              type="button"
              onClick={() => {
                const used = new Set(payments.map((row) => row.method));
                const nextMethod: PayMethod = !used.has('KBZPAY')
                  ? 'KBZPAY'
                  : !used.has('AYAPAY')
                    ? 'AYAPAY'
                    : 'CASH';
                const remaining = Math.max(0, grand - paid);
                setPayments((rows) => [
                  ...rows,
                  { method: nextMethod, amount: remaining > 0 ? String(remaining) : '0' },
                ]);
              }}
              className="min-h-9 text-xs font-medium text-link-blue hover:underline"
            >
              {t.addPayment}
            </button>
          ) : null}
        </div>
        {payments.map((payment, index) => (
          <div key={index} className="flex gap-2">
            <select
              value={payment.method}
              onChange={(event) =>
                setPayments((rows) =>
                  rows.map((row, rowIndex) =>
                    rowIndex === index ? { ...row, method: event.target.value as PayMethod } : row,
                  ),
                )
              }
              className="h-11 min-w-0 rounded-md border border-hairline-strong bg-canvas px-2 text-sm"
            >
              <option value="CASH">Cash</option>
              <option value="KBZPAY">KBZPay</option>
              <option value="AYAPAY">AYA Pay</option>
            </select>
            <Input
              value={payment.amount}
              onChange={(event) =>
                setPayments((rows) =>
                  rows.map((row, rowIndex) =>
                    rowIndex === index ? { ...row, amount: event.target.value } : row,
                  ),
                )
              }
              type="number"
              min="0"
              inputMode="decimal"
              aria-label="Payment amount"
            />
            {payments.length > 1 ? (
              <button
                type="button"
                aria-label="Remove payment"
                onClick={() =>
                  setPayments((rows) => rows.filter((_, rowIndex) => rowIndex !== index))
                }
                className="min-h-11 min-w-11 shrink-0 rounded-md border border-hairline text-steel hover:bg-surface"
              >
                <X size={15} className="mx-auto" />
              </button>
            ) : null}
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setPayments([{ method: 'CASH', amount: String(grand) }])}
            className="min-h-9 text-xs text-link-blue"
          >
            {t.fullCash}
          </button>
          <button
            type="button"
            onClick={() => setPayments([{ method: 'KBZPAY', amount: String(grand) }])}
            className="min-h-9 text-xs text-link-blue"
          >
            {t.fullKbz}
          </button>
          <button
            type="button"
            onClick={() => setPayments([{ method: 'AYAPAY', amount: String(grand) }])}
            className="min-h-9 text-xs text-link-blue"
          >
            {t.fullAya}
          </button>
        </div>
      </div>

      {payments.some((payment) => payment.method === 'CASH') ? (
        <div className="mt-4 rounded-md border border-hairline bg-canvas p-3">
          <label className="block text-xs font-medium text-steel">
            {t.cashReceived}
            <Input
              value={cashReceived}
              onChange={(event) => setCashReceived(event.target.value)}
              type="number"
              min="0"
              inputMode="decimal"
              placeholder="0"
            />
          </label>
          {cashPortion > 0 && cashReceived.trim() !== '' ? (
            <p className={`mt-2 flex justify-between text-sm ${changeDue < 0 ? 'text-[#9b1c1c]' : 'text-[#0e6b22]'}`}>
              <span>{changeDue < 0 ? t.shortfall : t.changeDue}</span>
              <span className="font-semibold tabular-nums">{money(Math.abs(changeDue))}</span>
            </p>
          ) : null}
        </div>
      ) : null}

      {cart.length > 0 ? (
        <div
          className={`mt-4 flex items-center justify-between rounded-md px-3 py-2 text-xs font-medium ${
            Number(discount) > subtotal || paid > grand
              ? 'badge-danger'
              : paid === grand
                ? 'badge-safe'
                : 'badge-warn'
          }`}
        >
          <span>
            {Number(discount) > subtotal
              ? t.discountError
              : paid > grand
                ? t.overpaidError
                : paid === grand
                  ? t.paidInFull
                  : t.balanceDue}
          </span>
          <span className="font-semibold tabular-nums">
            {Number(discount) > subtotal
              ? money(Number(discount) - subtotal)
              : paid > grand
                ? `+${money(paid - grand)}`
                : paid === grand
                  ? money(paid)
                  : money(grand - paid)}
          </span>
        </div>
      ) : null}

      <button
        type="button"
        disabled={
          busy ||
          cart.length === 0 ||
          Number(discount) > subtotal ||
          paid > grand
        }
        onClick={() => {
          void submit();
        }}
        className="mt-3 min-h-12 w-full rounded-md bg-primary text-sm font-medium text-white shadow-[0_2px_6px_rgba(10,21,48,0.16)] transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-hairline disabled:text-steel disabled:shadow-none"
      >
        {busy ? t.busy : `${t.checkout} · ${money(grand)}`}
      </button>
      <p className="mt-2 text-right text-xs text-steel">
        {t.paid}: <span className="tabular-nums font-medium text-charcoal">{money(paid)}</span>
      </p>
    </section>
  );
}

function RecentSales({
  data,
  locale,
  onReceipt,
}: {
  data: PosData;
  locale: 'en' | 'mm';
  onReceipt: (sale: PosSale) => void;
}) {
  const t = text[locale];
  return (
    <section className="rounded-lg border border-hairline bg-canvas">
      <div className="divide-y divide-hairline">
        {data.recentSales.length === 0 ? (
          <p className="p-8 text-center text-sm text-steel">{t.noSales}</p>
        ) : (
          data.recentSales.map((sale) => (
            <button
              type="button"
              key={sale.id}
              onClick={() => onReceipt(sale)}
              className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left hover:bg-surface-soft"
            >
              <div className="min-w-0">
                <p className="truncate font-mono text-xs">{sale.invoiceNo}</p>
                <p className="mt-1 text-sm">
                  {formatDateOnly(sale.saleDate)} · {sale.items} {t.items} · {sale.pcs} {t.pcs}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span
                  className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                    sale.paymentStatus === 'PAID'
                      ? 'badge-safe'
                      : sale.paymentStatus === 'PARTIAL'
                        ? 'badge-warn'
                        : 'badge-danger'
                  }`}
                >
                  {sale.paymentStatus}
                </span>
                <span className="font-semibold tabular-nums">{money(sale.grandTotal)}</span>
              </div>
            </button>
          ))
        )}
      </div>
    </section>
  );
}

function ReceiptModal({
  sale,
  branch,
  cashier,
  canDelete,
  t,
  locale,
  onClose,
  onReturn,
  onDeleted,
  onCopied,
  onCopyFailed,
}: {
  sale: PosSale;
  branch: { name: string; address: string; phone: string };
  cashier: string;
  canDelete: boolean;
  t: Copy;
  locale: 'en' | 'mm';
  onClose: () => void;
  onReturn: () => void;
  onDeleted: () => void;
  onCopied: () => void;
  onCopyFailed: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    document.body.classList.add('printing-receipt');
    return () => document.body.classList.remove('printing-receipt');
  }, []);

  const copy = async () => {
    const ok = await copyText(buildChatText(sale, branch, locale));
    if (ok) {
      setCopied(true);
      onCopied();
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      onCopyFailed();
    }
  };

  const handleDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const res = await deleteSale(sale.id);
      if (!res.ok) {
        setDeleteError(res.error);
        return;
      }
      onDeleted();
    } catch (reason) {
      setDeleteError(
        reason instanceof Error ? reason.message : 'Unable to delete sale',
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal onClose={onClose} label={t.close}>
      <div className="receipt-print mx-auto max-w-sm font-mono text-[12px] leading-relaxed text-black">
        <img
          src="/logo.png"
          alt="Get On Fashion"
          width={56}
          height={56}
          className="mx-auto mb-2 h-14 w-14 rounded-full border border-black/20 bg-black object-cover"
        />
        <p className="text-center text-base font-semibold">{branch.name}</p>
        {branch.address ? <p className="mt-1 text-center text-[11px]">{branch.address}</p> : null}
        {branch.phone ? <p className="text-center text-[11px]">{branch.phone}</p> : null}
        <p className="mt-2 text-center text-[11px]">
          {t.invoice}: {sale.invoiceNo}
          <br />
          {formatDateTime(sale.saleDate)}
          <br />
          {t.cashier}: {cashier}
        </p>
        <div className="my-3 border-t border-dashed border-black" />
        {sale.lines.map((line) => (
          <div key={`${line.variantId}-${line.itemCode}`} className="mb-2 flex justify-between gap-2">
            <span className="min-w-0 break-words">
              {line.nameEn}
              <br />
              {line.itemCode} · {line.pcs} × {money(line.actualUnitPrice)}
            </span>
            <span className="shrink-0 text-right tabular-nums">{money(line.lineTotal)}</span>
          </div>
        ))}
        <div className="border-t border-dashed border-black pt-2">
          <div className="flex justify-between">
            <span>{t.subtotal}</span>
            <span className="tabular-nums">{money(sale.subtotal)}</span>
          </div>
          {Number(sale.discount) > 0 ? (
            <div className="flex justify-between">
              <span>{t.discount}</span>
              <span className="tabular-nums">-{money(sale.discount)}</span>
            </div>
          ) : null}
          {Number(sale.deliveryFee) > 0 ? (
            <div className="flex justify-between">
              <span>{t.delivery}</span>
              <span className="tabular-nums">{money(sale.deliveryFee)}</span>
            </div>
          ) : null}
          <div className="mt-1 flex justify-between border-t border-black pt-1 text-sm font-semibold">
            <span>{t.grand}</span>
            <span className="tabular-nums">{money(sale.grandTotal)}</span>
          </div>
          <div className="mt-1 flex justify-between">
            <span>{t.paid}</span>
            <span className="tabular-nums">{money(sale.paidAmount)}</span>
          </div>
          {Number(sale.balanceDue) > 0 ? (
            <div className="flex justify-between font-semibold">
              <span>{t.balanceDue}</span>
              <span className="tabular-nums">{money(sale.balanceDue)}</span>
            </div>
          ) : null}
          {sale.cashTendered && sale.changeDue ? (
            <>
              <div className="flex justify-between">
                <span>{t.cashReceived}</span>
                <span className="tabular-nums">{money(sale.cashTendered)}</span>
              </div>
              <div className="flex justify-between">
                <span>{t.changeDue}</span>
                <span className="tabular-nums">{money(sale.changeDue)}</span>
              </div>
            </>
          ) : null}
          <p className="mt-2 text-[11px]">{sale.paymentMethods.join(', ')} · {sale.paymentStatus}</p>
          {sale.isCod ? <p className="text-[11px]">{t.codNote}</p> : null}
        </div>
        {sale.customerName || sale.deliveryAddress ? (
          <div className="mt-2 border-t border-dashed border-black pt-2 text-[11px]">
            {sale.customerName ? <p>{t.customer}: {sale.customerName}</p> : null}
            {sale.customerPhone ? <p>{t.phone}: {sale.customerPhone}</p> : null}
            {sale.deliveryAddress ? <p>{t.address}: {sale.deliveryAddress}</p> : null}
          </div>
        ) : null}
        <p className="mt-3 text-center text-[11px]">{t.thankYou}</p>
      </div>

      <div className="app-chrome mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            void copy();
          }}
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md border border-hairline-strong text-sm font-medium text-charcoal hover:bg-surface"
        >
          {copied ? <Check size={16} /> : <ClipboardCopy size={16} />}
          {copied ? t.copied : t.copyChat}
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md bg-primary text-sm font-medium text-white"
        >
          <Printer size={16} />
          {t.print}
        </button>
      </div>
      <div className="app-chrome mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onReturn}
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md border border-hairline-strong text-sm font-medium text-charcoal hover:bg-surface"
        >
          <ReceiptText size={16} />
          {locale === 'mm' ? 'ပြန်လဲ / ငွေပြန်' : 'Exchange / Refund'}
        </button>
        {canDelete ? (
          <button
            type="button"
            onClick={() => {
              setDeleteError('');
              setConfirmDelete((value) => !value);
            }}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border border-error/30 bg-canvas px-3.5 text-sm font-medium text-[#9b1c1c] transition hover:bg-tint-rose"
          >
            <Trash2 size={15} />
            {t.deleteSale}
          </button>
        ) : null}
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-hairline-strong px-4 text-sm font-medium text-charcoal hover:bg-surface"
        >
          <X size={16} />
          {t.close}
        </button>
      </div>

      {canDelete && confirmDelete ? (
        <div className="app-chrome mt-3 space-y-3 rounded-lg border border-error/30 bg-tint-rose/60 p-3.5">
          <div className="flex items-start gap-2.5 text-[#9b1c1c]">
            <AlertTriangle size={17} className="mt-0.5 shrink-0" />
            <div className="text-xs leading-relaxed">
              <p className="text-sm font-semibold">{t.deleteSaleTitle}</p>
              <p className="mt-1 text-[#7f1d1d]">{t.deleteSaleBody}</p>
            </div>
          </div>
          {deleteError ? (
            <p className="rounded-md border border-error/30 bg-canvas px-3 py-2 text-xs font-medium text-[#9b1c1c]">
              {deleteError}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setConfirmDelete(false);
                setDeleteError('');
              }}
              className="min-h-10 rounded-md border border-hairline-strong bg-canvas px-3.5 text-xs font-medium text-charcoal"
            >
              {t.cancel}
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void handleDelete()}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-error px-4 text-xs font-medium text-white transition hover:bg-[#c92a2a] disabled:opacity-60"
            >
              <Trash2 size={14} />
              {deleting ? t.deleting : t.deleteSale}
            </button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
