'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Check,
  ClipboardCopy,
  ClipboardList,
  PackageCheck,
  RotateCcw,
  Search,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  deleteSale,
  recordSalePayment,
  updateDeliveryStatus,
  type SalesActionResult,
} from '@/actions/sales.actions';
import { RefreshButton } from '@/components/shared/refresh-button';
import SaleReturnModal from '@/components/shared/sale-return-modal';
import { NumberInput } from '@/components/shared/number-input';
import { formatDateOnly } from '@/lib/format';
import type { OrderDto, OrdersData } from '@/lib/orders-data';

type Props = { data: OrdersData; locale: 'en' | 'mm' };
type PayMethod = 'CASH' | 'KBZPAY' | 'AYAPAY';

const copy = {
  en: {
    title: 'Online & COD Orders',
    subtitle: 'Operations workspace',
    tabs: ['Online & COD Orders', 'Deposits & Credit Due', 'Returns & Exchanges'],
    pending: 'Pending shipment',
    shipped: 'In transit',
    receivables: 'Receivables',
    outstanding: 'Total outstanding',
    search: 'Search invoice, customer, phone or address',
    all: 'All',
    unpaid: 'Unpaid',
    partial: 'Partial',
    paid: 'Paid',
    cod: 'COD only',
    invoice: 'Invoice',
    customer: 'Customer',
    status: 'Status',
    total: 'Grand Total',
    balance: 'Balance Due',
    detail: 'Details',
    payment: 'Record Payment',
    ship: 'Mark shipped',
    deliver: 'Mark delivered',
    return: 'Cancel order',
    close: 'Close',
    amount: 'Amount',
    method: 'Method',
    note: 'Note',
    save: 'Save payment',
    no: 'No matching records',
    exchange: 'Exchange / Refund',
    history: 'Payment history',
    subtotal: 'Subtotal',
    discount: 'Discount',
    delivery: 'Delivery Fee',
    copyChat: 'Copy for Messenger / Viber',
    copied: 'Copied!',
    copyFailed: 'Copy failed. Please copy manually.',
    cashier: 'Cashier',
    codNote: 'COD — collect on delivery',
    thankYou: 'Thank you for shopping with us!',
    address: 'Delivery address',
    phone: 'Phone',
    items: 'Items',
    pcs: 'Pcs',
    busy: 'Processing…',
    reason: 'Reason',
    deleteSale: 'Delete Sale',
    deleting: 'Deleting…',
    deleteSaleTitle: 'Delete this sale permanently?',
    deleteSaleBody:
      'Restores inventory, removes Cash/KBZPay/AYAPay wallet entries for this order, and recalculates account running balances.',
    cancel: 'Cancel',
  },
  mm: {
    title: 'အွန်လိုင်းနှင့် အိမ်အရောက်ငွေချေ အော်ဒါများ',
    subtitle: 'လုပ်ငန်းခွင်',
    tabs: ['အွန်လိုင်းနှင့် COD', 'အပ်ငွေနှင့် ကြွေးကျန်', 'ပြန်လဲနှင့် ငွေပြန်မှတ်တမ်း'],
    pending: 'ပို့ရန်ကျန်',
    shipped: 'ပို့ဆောင်နေဆဲ',
    receivables: 'ရရန်ရှိသူ',
    outstanding: 'စုစုပေါင်းကြွေးကျန်',
    search: 'ဘောင်ချာ၊ ဝယ်သူ၊ ဖုန်း သို့မဟုတ် လိပ်စာရှာရန်',
    all: 'အားလုံး',
    unpaid: 'မပေးရသေး',
    partial: 'တစ်စိတ်တစ်ပိုင်း',
    paid: 'ပေးပြီး',
    cod: 'COD သာ',
    invoice: 'ဘောင်ချာ',
    customer: 'ဝယ်သူ',
    status: 'အခြေအနေ',
    total: 'ကျသင့်ငွေ',
    balance: 'ကြွေးကျန်',
    detail: 'အသေးစိတ်',
    payment: 'ငွေလက်ခံမည်',
    ship: 'ပို့ပြီးဟုမှတ်မည်',
    deliver: 'ရောက်ပြီးဟုမှတ်မည်',
    return: 'အော်ဒါပယ်မည်',
    close: 'ပိတ်မည်',
    amount: 'ပမာဏ',
    method: 'နည်းလမ်း',
    note: 'မှတ်ချက်',
    save: 'ငွေသွင်းမှတ်မည်',
    no: 'ကိုက်ညီသောမှတ်တမ်းမရှိပါ',
    exchange: 'ပြန်လဲ / ငွေပြန်',
    history: 'ငွေပေးချေမှု မှတ်တမ်း',
    subtotal: 'စုစုပေါင်း',
    discount: 'လျှော့ဈေး',
    delivery: 'ပို့ခ',
    copyChat: 'Messenger / Viber အတွက် ကူးမည်',
    copied: 'ကူးယူပြီးပါပြီ!',
    copyFailed: 'ကူးယူ၍ မရပါ။ ကိုယ်တိုင် ကူးယူပါ။',
    cashier: 'ငွေကိုင်',
    codNote: 'COD — အိမ်အရောက် ငွေချေရမည်',
    thankYou: 'ကျွန်ုပ်တို့တွင် ဝယ်ယူသည့်အတွက် ကျေးဇူးတင်ပါသည်!',
    address: 'ပို့ရန်လိပ်စာ',
    phone: 'ဖုန်း',
    items: 'ပစ္စည်း',
    pcs: 'အရေအတွက်',
    busy: 'လုပ်ဆောင်နေသည်…',
    reason: 'အကြောင်းရင်း',
    deleteSale: 'အရောင်းဖျက်မည်',
    deleting: 'ဖျက်နေသည်…',
    deleteSaleTitle: 'ဤအရောင်းကို အပြီးဖျက်မည်လား?',
    deleteSaleBody:
      'စတော့အရေအတွက်ကို ပြန်ထည့်ပေးမည်၊ Cash/KBZPay/AYAPay ငွေစာရင်းမှ ဖယ်ရှားပေးမည်ဖြစ်ပြီး လက်ကျန်ငွေအားလုံးကို ပြန်တွက်ပေးပါမည်။',
    cancel: 'မလုပ်တော့ပါ',
  },
} as const;

function money(value: string | number): string {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number)) return '0 Ks';
  return `${number.toLocaleString('en-US', { maximumFractionDigits: 2 })} Ks`;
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
  order: OrderDto,
  branchName: string,
  locale: 'en' | 'mm',
  t: (typeof copy)['en'] | (typeof copy)['mm'],
): string {
  const lines: string[] = [];
  lines.push(branchName);
  lines.push(`${t.invoice}: ${order.invoiceNo}`);
  lines.push(new Date(order.saleDate).toLocaleString(locale === 'mm' ? 'en-GB' : 'en-US'));
  lines.push('--------------------------------');
  for (const item of order.items) {
    lines.push(`${item.itemCode} · ${locale === 'mm' ? item.nameMm : item.nameEn}`);
    lines.push(`  ${item.size} · ${item.pcs} ${t.pcs} × ${money(item.actualUnitPrice)}`);
  }
  lines.push('--------------------------------');
  lines.push(`${t.subtotal}: ${money(order.subtotal)}`);
  if (Number(order.discount) > 0) lines.push(`${t.discount}: -${money(order.discount)}`);
  if (Number(order.deliveryFee) > 0) lines.push(`${t.delivery}: ${money(order.deliveryFee)}`);
  lines.push(`${t.total}: ${money(order.grandTotal)}`);
  lines.push(`${t.paid}: ${money(order.paidAmount)}`);
  if (Number(order.balanceDue) > 0) lines.push(`${t.balance}: ${money(order.balanceDue)}`);
  if (order.isCod) lines.push(t.codNote);
  if (order.customerName) lines.push(`${t.customer}: ${order.customerName}`);
  if (order.phone) lines.push(`${t.phone}: ${order.phone}`);
  if (order.address) lines.push(`${t.address}: ${order.address}`);
  lines.push('--------------------------------');
  lines.push(t.thankYou);
  return lines.join('\n');
}

function Badge({
  children,
  tone = 'gray',
}: {
  children: React.ReactNode;
  tone?: 'safe' | 'warn' | 'danger' | 'sky' | 'gray';
}) {
  const cls =
    tone === 'safe'
      ? 'badge-safe'
      : tone === 'warn'
        ? 'badge-warn'
        : tone === 'danger'
          ? 'badge-danger'
          : tone === 'sky'
            ? 'border border-info/25 bg-tint-sky text-[#004b8d]'
            : 'border border-hairline bg-tint-gray text-charcoal';
  return <span className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${cls}`}>{children}</span>;
}

function statusTone(status: string): 'safe' | 'warn' | 'danger' | 'sky' | 'gray' {
  if (status === 'PAID' || status === 'DELIVERED') return 'safe';
  if (status === 'SHIPPED') return 'sky';
  if (status === 'PENDING' || status === 'PARTIAL' || status === 'EXCHANGE') return 'warn';
  if (status === 'UNPAID' || status === 'CANCELLED_RETURNED' || status === 'REFUNDED' || status === 'REFUND') return 'danger';
  return 'gray';
}

function SummaryCard({
  label,
  value,
  tone = 'neutral',
}: {
  label: string;
  value: string | number;
  tone?: 'neutral' | 'safe' | 'warn' | 'danger';
}) {
  const valueClass =
    tone === 'safe'
      ? 'text-[#0e6b22]'
      : tone === 'warn'
        ? 'text-[#793400]'
        : tone === 'danger'
          ? 'text-[#9b1c1c]'
          : 'text-primary';
  const cardBorder =
    tone === 'danger'
      ? 'border-error/30 bg-tint-rose/20'
      : tone === 'warn'
        ? 'border-warning/30 bg-tint-peach/20'
        : tone === 'safe'
          ? 'border-success/25 bg-tint-mint/20'
          : '';
  return (
    <div className={`ui-card p-4 ${cardBorder}`}>
      <p className="text-xs font-medium text-steel">{label}</p>
      <p className={`mt-2 text-2xl font-semibold tabular-nums ${valueClass}`}>{value}</p>
    </div>
  );
}

export default function OrdersClient({ data, locale }: Props) {
  const router = useRouter();
  const t = copy[locale];
  const [tab, setTab] = useState(0);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [codOnly, setCodOnly] = useState(false);
  const [selected, setSelected] = useState<OrderDto | null>(null);
  const [returnSale, setReturnSale] = useState<OrderDto | null>(null);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PayMethod>('CASH');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const submitLock = useRef(false);

  useEffect(() => {
    setCopied(false);
    setPaymentOpen(false);
    setConfirmDelete(false);
    setError('');
  }, [selected?.id]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (returnSale) setReturnSale(null);
      else if (selected) {
        setSelected(null);
        setPaymentOpen(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [returnSale, selected]);

  const filtered = useMemo(
    () =>
      data.orders.filter((row) => {
        const q = query.toLowerCase();
        const found =
          !q ||
          [row.invoiceNo, row.customerName, row.phone, row.address].some((value) =>
            value.toLowerCase().includes(q),
          );
        const tabMatch =
          tab === 0
            ? row.channel === 'ONLINE'
            : tab === 1
              ? Number(row.balanceDue) > 0
              : row.returns.length > 0;
        const filterMatch =
          tab !== 0 ||
          ((status === 'ALL' || row.deliveryStatus === status) &&
            (paymentFilter === 'ALL' || row.paymentStatus === paymentFilter) &&
            (!codOnly || row.isCod));
        return found && tabMatch && filterMatch;
      }),
    [data.orders, query, status, paymentFilter, codOnly, tab],
  );

  const run = (action: () => Promise<SalesActionResult<unknown>>) => {
    if (submitLock.current) return;
    submitLock.current = true;
    setBusy(true);
    setError('');
    void action()
      .then((res) => {
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setPaymentOpen(false);
        setConfirmDelete(false);
        setSelected(null);
        router.refresh();
      })
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : 'Action failed');
      })
      .finally(() => {
        submitLock.current = false;
        setBusy(false);
      });
  };

  const handleCopy = async () => {
    if (!selected) return;
    const ok = await copyText(buildChatText(selected, data.branchName, locale, t));
    if (!ok) {
      setError(t.copyFailed);
      return;
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-steel">{t.subtitle}</p>
          <h1 className="font-display mt-1 text-2xl font-bold leading-relaxed text-primary sm:text-3xl">{t.title}</h1>
          <p className="mt-1 text-xs text-steel">
            {t.cashier}: {data.cashierName} · {data.branchName}
          </p>
        </div>
        <RefreshButton locale={locale} />
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <SummaryCard
          label={t.pending}
          value={data.summary.pending}
          tone={data.summary.pending > 0 ? 'warn' : 'safe'}
        />
        <SummaryCard label={t.shipped} value={data.summary.shipped} />
        <SummaryCard
          label={t.receivables}
          value={data.summary.receivables}
          tone={data.summary.receivables > 0 ? 'danger' : 'safe'}
        />
        <SummaryCard
          label={t.outstanding}
          value={money(data.summary.outstanding)}
          tone={Number(data.summary.outstanding) > 0 ? 'danger' : 'safe'}
        />
      </div>

      <div className="no-scrollbar overflow-x-auto border-b border-hairline">
        <div className="flex min-w-max">
          {t.tabs.map((label, index) => (
            <button
              type="button"
              key={label}
              onClick={() => setTab(index)}
              className={`min-h-11 border-b-2 px-4 text-sm ${
                tab === index ? 'border-primary text-primary' : 'border-transparent text-steel'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <p className="rounded-md border border-tint-rose bg-tint-rose px-3 py-2 text-sm text-[#9b1c1c]">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-0 flex-1 basis-full sm:basis-auto">
          <Search className="pointer-events-none absolute left-3 top-3 text-steel" size={18} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t.search}
            className="h-11 w-full rounded-md border border-hairline-strong bg-canvas pl-10 pr-3 text-sm text-ink outline-none focus:border-accent focus:ring-1 focus:ring-accent"
          />
        </div>
        {tab === 0 ? (
          <>
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="h-11 min-w-0 rounded-md border border-hairline-strong bg-canvas px-3 text-sm"
            >
              <option value="ALL">{t.all}</option>
              <option value="PENDING">PENDING</option>
              <option value="SHIPPED">SHIPPED</option>
              <option value="DELIVERED">DELIVERED</option>
              <option value="CANCELLED_RETURNED">RETURNED</option>
            </select>
            <select
              value={paymentFilter}
              onChange={(event) => setPaymentFilter(event.target.value)}
              className="h-11 min-w-0 rounded-md border border-hairline-strong bg-canvas px-3 text-sm"
            >
              <option value="ALL">{t.all}</option>
              <option value="UNPAID">{t.unpaid}</option>
              <option value="PARTIAL">{t.partial}</option>
              <option value="PAID">{t.paid}</option>
            </select>
            <label className="flex min-h-11 items-center gap-2 rounded-md border border-hairline px-3 text-sm">
              <input
                type="checkbox"
                checked={codOnly}
                onChange={(event) => setCodOnly(event.target.checked)}
                className="h-5 w-5"
              />
              {t.cod}
            </label>
          </>
        ) : null}
      </div>

      <div className="ui-card overflow-hidden">
        <div className="hidden grid-cols-[1.1fr_1.5fr_1fr_1fr_1fr_1fr] gap-3 bg-surface px-4 py-3 text-xs font-semibold text-steel md:grid">
          <span>{t.invoice}</span>
          <span>{t.customer}</span>
          <span>{t.status}</span>
          <span className="text-right">{t.total}</span>
          <span className="text-right">{t.balance}</span>
          <span />
        </div>
        {filtered.map((row) => (
          <button
            type="button"
            key={row.id}
            onClick={() => {
              setSelected(row);
              setAmount(row.balanceDue);
              setNote('');
            }}
            className="grid w-full gap-2 border-b border-hairline-soft p-4 text-left hover:bg-surface-soft md:grid-cols-[1.1fr_1.5fr_1fr_1fr_1fr_1fr] md:items-center md:gap-3"
          >
            <span className="truncate font-mono text-xs">{row.invoiceNo}</span>
            <span className="min-w-0">
              <b className="block truncate font-medium">{row.customerName}</b>
              <small className="block truncate text-xs text-steel">{row.phone}</small>
            </span>
            <span className="flex min-w-0 flex-wrap items-center gap-1.5">
              <Badge tone={statusTone(tab === 2 ? (row.returns[0]?.type ?? '') : row.deliveryStatus)}>
                {tab === 2 ? row.returns[0]?.type : row.deliveryStatus}
              </Badge>
              <Badge tone={statusTone(row.paymentStatus)}>{row.paymentStatus}</Badge>
            </span>
            <span className="tabular-nums md:text-right">
              <span className="mr-1 text-xs text-steel md:hidden">{t.total}:</span>
              {money(row.grandTotal)}
            </span>
            <span
              className={`font-semibold tabular-nums md:text-right ${
                Number(row.balanceDue) > 0 ? 'text-[#9b1c1c]' : 'text-[#0e6b22]'
              }`}
            >
              <span className="mr-1 text-xs font-normal text-steel md:hidden">{t.balance}:</span>
              {money(row.balanceDue)}
            </span>
            <span className="text-sm font-medium text-link-blue md:text-right">{t.detail}</span>
          </button>
        ))}
        {filtered.length === 0 ? (
          <p className="p-10 text-center text-sm text-steel">{t.no}</p>
        ) : null}
      </div>

      {selected ? (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-primary/35 backdrop-blur-[1px] sm:items-center sm:p-4">
          <div className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-xl bg-canvas p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-lg sm:pb-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-mono text-xs">{selected.invoiceNo}</p>
                <h2 className="mt-1 truncate text-xl font-semibold text-primary">
                  {selected.customerName}
                </h2>
                <p className="truncate text-sm text-steel">
                  {[selected.phone, selected.address].filter(Boolean).join(' · ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label={t.close}
                className="min-h-11 min-w-11 shrink-0 rounded-md px-3 text-xl leading-none text-steel hover:bg-surface"
              >
                <X size={18} className="mx-auto" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                void handleCopy();
              }}
              className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-hairline-strong text-sm font-medium text-charcoal hover:bg-surface"
            >
              {copied ? <Check size={16} /> : <ClipboardCopy size={16} />}
              {copied ? t.copied : t.copyChat}
            </button>

            <div className="mt-5 space-y-3">
              {selected.items.map((item) => (
                <div
                  key={item.variantId}
                  className="flex justify-between gap-3 border-b border-hairline-soft pb-3 text-sm"
                >
                  <span className="min-w-0 break-words">
                    {item.itemCode} · {locale === 'mm' ? item.nameMm : item.nameEn}
                    <small className="block text-steel">
                      {item.size} · {item.pcs} {t.pcs}
                    </small>
                  </span>
                  <span className="shrink-0 tabular-nums">{money(item.actualUnitPrice)}</span>
                </div>
              ))}
            </div>

            <div className="mt-5 space-y-1 rounded-md border border-hairline bg-surface-soft p-3 text-sm">
              <div className="flex justify-between">
                <span className="text-steel">{t.subtotal}</span>
                <span className="tabular-nums">{money(selected.subtotal)}</span>
              </div>
              {Number(selected.discount) > 0 ? (
                <div className="flex justify-between">
                  <span className="text-steel">{t.discount}</span>
                  <span className="tabular-nums">-{money(selected.discount)}</span>
                </div>
              ) : null}
              {Number(selected.deliveryFee) > 0 ? (
                <div className="flex justify-between">
                  <span className="text-steel">{t.delivery}</span>
                  <span className="tabular-nums">{money(selected.deliveryFee)}</span>
                </div>
              ) : null}
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
              <div>
                <p className="text-steel">{t.total}</p>
                <p className="font-semibold tabular-nums">{money(selected.grandTotal)}</p>
              </div>
              <div>
                <p className="text-steel">{t.paid}</p>
                <p className="tabular-nums">{money(selected.paidAmount)}</p>
              </div>
              <div>
                <p className="text-steel">{t.balance}</p>
                <p className="font-semibold tabular-nums text-warning">
                  {money(selected.balanceDue)}
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {selected.deliveryStatus === 'PENDING' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    run(() =>
                      updateDeliveryStatus({
                        saleId: selected.id,
                        status: 'SHIPPED',
                      }),
                    )
                  }
                  className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 text-sm text-white disabled:opacity-60"
                >
                  <Truck size={16} />
                  {busy ? t.busy : t.ship}
                </button>
              ) : null}
              {selected.deliveryStatus === 'SHIPPED' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    run(() =>
                      updateDeliveryStatus({
                        saleId: selected.id,
                        status: 'DELIVERED',
                      }),
                    )
                  }
                  className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 text-sm text-white disabled:opacity-60"
                >
                  <PackageCheck size={16} />
                  {busy ? t.busy : t.deliver}
                </button>
              ) : null}
              {Number(selected.balanceDue) > 0 &&
              selected.deliveryStatus !== 'CANCELLED_RETURNED' ? (
                <button
                  type="button"
                  onClick={() => setPaymentOpen((value) => !value)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-md border border-hairline-strong px-4 text-sm text-charcoal hover:bg-surface"
                >
                  <ClipboardList size={16} />
                  {t.payment}
                </button>
              ) : null}
              {selected.deliveryStatus !== 'CANCELLED_RETURNED' ? (
                <button
                  type="button"
                  onClick={() => setReturnSale(selected)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-md border border-hairline-strong px-4 text-sm text-charcoal hover:bg-surface"
                >
                  <RotateCcw size={16} />
                  {t.exchange}
                </button>
              ) : null}
              {selected.channel === 'ONLINE' &&
              selected.deliveryStatus !== 'CANCELLED_RETURNED' &&
              Number(selected.paidAmount) === 0 ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    run(() =>
                      updateDeliveryStatus({
                        saleId: selected.id,
                        status: 'CANCELLED_RETURNED',
                      }),
                    )
                  }
                  className="min-h-11 rounded-md bg-error px-4 text-sm font-medium text-white transition hover:bg-[#c92a2a] disabled:opacity-60"
                >
                  {t.return}
                </button>
              ) : null}
              {data.role === 'OWNER' && selected.returns.length === 0 ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setError('');
                    setConfirmDelete((value) => !value);
                  }}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-error/30 bg-canvas px-3.5 text-sm font-medium text-[#9b1c1c] transition hover:bg-tint-rose disabled:opacity-60"
                >
                  <Trash2 size={15} />
                  {t.deleteSale}
                </button>
              ) : null}
            </div>

            {error ? (
              <p className="mt-3 flex items-center gap-2 rounded-md border border-error/30 bg-tint-rose px-3 py-2 text-xs font-medium text-[#9b1c1c]">
                <AlertTriangle size={14} className="shrink-0" />
                {error}
              </p>
            ) : null}

            {data.role === 'OWNER' && confirmDelete ? (
              <div className="mt-3 space-y-3 rounded-lg border border-error/30 bg-tint-rose/60 p-3.5">
                <div className="flex items-start gap-2.5 text-[#9b1c1c]">
                  <AlertTriangle size={17} className="mt-0.5 shrink-0" />
                  <div className="text-xs leading-relaxed">
                    <p className="text-sm font-semibold">{t.deleteSaleTitle}</p>
                    <p className="mt-1 text-[#7f1d1d]">{t.deleteSaleBody}</p>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="min-h-10 rounded-md border border-hairline-strong bg-canvas px-3.5 text-xs font-medium text-charcoal"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run(() => deleteSale(selected.id))}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-error px-4 text-xs font-medium text-white transition hover:bg-[#c92a2a] disabled:opacity-60"
                  >
                    <Trash2 size={14} />
                    {busy ? t.deleting : t.deleteSale}
                  </button>
                </div>
              </div>
            ) : null}

            {selected.payments.length > 0 ? (
              <div className="mt-5 border-t border-hairline pt-4">
                <h3 className="font-medium">{t.history}</h3>
                {selected.payments.map((item, index) => (
                  <p
                    key={`${item.date}-${index}`}
                    className="mt-2 flex justify-between gap-3 text-sm"
                  >
                    <span className="min-w-0 truncate">
                      {item.method} · {formatDateOnly(item.date)}
                    </span>
                    <span className="shrink-0 tabular-nums">{money(item.amount)}</span>
                  </p>
                ))}
              </div>
            ) : null}

            {paymentOpen ? (
              <div className="mt-5 rounded-lg border border-hairline bg-surface-soft p-4">
                <h3 className="font-medium">{t.payment}</h3>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <NumberInput
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    min="1"
                    className="h-11 min-w-0 rounded-md border border-hairline-strong bg-canvas px-3 text-sm tabular-nums"
                    placeholder={t.amount}
                  />
                  <select
                    value={method}
                    onChange={(event) => setMethod(event.target.value as PayMethod)}
                    className="h-11 min-w-0 rounded-md border border-hairline-strong bg-canvas px-3 text-sm"
                  >
                    <option value="CASH">Cash</option>
                    <option value="KBZPAY">KBZPay</option>
                    <option value="AYAPAY">AYA Pay</option>
                  </select>
                  <input
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    maxLength={240}
                    className="h-11 min-w-0 rounded-md border border-hairline-strong bg-canvas px-3 text-sm sm:col-span-2"
                    placeholder={t.note}
                  />
                  <button
                    type="button"
                    disabled={busy || Number(amount) <= 0}
                    onClick={() =>
                      run(() =>
                        recordSalePayment({
                          saleId: selected.id,
                          amount: Number(amount),
                          method,
                          note: note.trim() || undefined,
                        }),
                      )
                    }
                    className="min-h-11 rounded-md bg-primary px-3 text-sm text-white disabled:opacity-60 sm:col-span-2"
                  >
                    {busy ? t.busy : t.save}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {returnSale ? (
        <SaleReturnModal
          sale={returnSale}
          variants={data.variants}
          locale={locale}
          onClose={() => {
            setReturnSale(null);
            setSelected(null);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}
