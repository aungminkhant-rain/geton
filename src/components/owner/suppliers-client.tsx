'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Pencil, Trash2 } from 'lucide-react';
import {
  createPurchaseOrder,
  createSupplier,
  deleteSupplier,
  recordSupplierPayment,
  updateSupplier,
} from '@/actions/supplier.actions';
import { NumberInput } from '@/components/shared/number-input';
import { RefreshButton } from '@/components/shared/refresh-button';
import type { SupplierData } from '@/lib/supplier-data';
import { formatDateOnly } from '@/lib/format';

type Props = { data: SupplierData; locale: 'en' | 'mm' };
type Line = { variantId: string; pcs: string; unitCost: string };

const copy = {
  en: {
    eyebrow: 'Owner procurement',
    title: 'Suppliers & Purchase Orders',
    newPo: 'New Purchase Order',
    suppliers: 'Suppliers',
    openPos: 'Open POs',
    balanceDue: 'Balance Due',
    totalPurchased: 'Total Purchased',
    tabOrders: 'Purchase Orders',
    tabPayables: 'Unpaid Payables',
    tabSuppliers: 'Suppliers',
    searchPo: 'Search PO or supplier',
    allStatuses: 'All statuses',
    noOrders: 'No purchase orders found.',
    addSupplier: '+ Add Supplier',
    editSupplier: 'Edit Supplier',
    addSupplierTitle: 'Add Supplier',
    edit: 'Edit',
    delete: 'Delete',
    deleting: 'Deleting…',
    confirmDeleteTitle: 'Confirm permanent delete',
    confirmDeleteSupplier:
      'Delete this supplier? Suppliers with recorded purchase orders cannot be deleted.',
    recordPayment: 'Record Payment',
    recordPaymentTitle: 'Record Supplier Payment',
    total: 'Total',
    paid: 'Paid',
    due: 'Due',
    purchased: 'Purchased',
    paymentHistory: 'Payment history',
    items: 'Items',
    addLine: '+ Add line',
    supplierName: 'Supplier name',
    phone: 'Phone',
    address: 'Address',
    amount: 'Amount',
    note: 'Note',
    initialPayment: 'Initial payment',
    payMethodOptional: 'Payment method (if paying now)',
    cancel: 'Cancel',
    save: 'Save',
    saving: 'Saving…',
    noSuppliersHint: 'Add a supplier first before creating a purchase order.',
    addItemHint: 'Add at least one item line.',
  },
  mm: {
    eyebrow: 'ပိုင်ရှင်ဝယ်ယူမှု',
    title: 'ပေးသွင်းသူများနှင့် ဝယ်ယူအော်ဒါများ',
    newPo: 'ဝယ်ယူအော်ဒါအသစ်',
    suppliers: 'ပေးသွင်းသူများ',
    openPos: 'ပေးရန်ကျန် PO',
    balanceDue: 'ပေးရန်ကျန်ငွေ',
    totalPurchased: 'စုစုပေါင်းဝယ်ယူမှု',
    tabOrders: 'ဝယ်ယူအော်ဒါများ',
    tabPayables: 'ပေးရန်ကျန်ငွေများ',
    tabSuppliers: 'ပေးသွင်းသူများ',
    searchPo: 'PO သို့မဟုတ် ပေးသွင်းသူ ရှာရန်',
    allStatuses: 'အခြေအနေအားလုံး',
    noOrders: 'ဝယ်ယူအော်ဒါ မရှိပါ။',
    addSupplier: '+ ပေးသွင်းသူထည့်မည်',
    editSupplier: 'ပေးသွင်းသူပြင်မည်',
    addSupplierTitle: 'ပေးသွင်းသူအသစ်ထည့်ရန်',
    edit: 'ပြင်ရန်',
    delete: 'ဖျက်မည်',
    deleting: 'ဖျက်နေသည်…',
    confirmDeleteTitle: 'အပြီးဖျက်ရန် အတည်ပြုပါ',
    confirmDeleteSupplier:
      'ဤပေးသွင်းသူကို ဖျက်မည်လား? ဝယ်ယူအော်ဒါမှတ်တမ်းရှိပြီးသော ပေးသွင်းသူများကို မဖျက်နိုင်ပါ။',
    recordPayment: 'ငွေပေးချေမှုမှတ်မည်',
    recordPaymentTitle: 'ပေးသွင်းသူသို့ ငွေပေးချေရန်',
    total: 'စုစုပေါင်း',
    paid: 'ပေးပြီး',
    due: 'ကျန်ငွေ',
    purchased: 'ဝယ်ယူပြီး',
    paymentHistory: 'ငွေပေးချေမှု မှတ်တမ်း',
    items: 'ပစ္စည်းများ',
    addLine: '+ ပစ္စည်းထည့်မည်',
    supplierName: 'ပေးသွင်းသူအမည်',
    phone: 'ဖုန်း',
    address: 'လိပ်စာ',
    amount: 'ပမာဏ',
    note: 'မှတ်ချက်',
    initialPayment: 'ကနဦးပေးငွေ',
    payMethodOptional: 'ငွေပေးချေနည်း (ယခုပေးလျှင်)',
    cancel: 'မလုပ်တော့ပါ',
    save: 'သိမ်းမည်',
    saving: 'သိမ်းဆည်းနေသည်…',
    noSuppliersHint: 'ဝယ်ယူအော်ဒါမဖန်တီးမီ ပေးသွင်းသူတစ်ဦး အရင်ထည့်ပါ။',
    addItemHint: 'အနည်းဆုံး ပစ္စည်းတစ်မျိုး ထည့်ပါ။',
  },
} as const;

function money(v: string): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return '0 Ks';
  return `${n.toLocaleString('en-US', { maximumFractionDigits: 2 })} Ks`;
}

function todayLocalIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function SuppliersClient({ data, locale }: Props) {
  const router = useRouter();
  const t = copy[locale];
  const lock = useRef(false);
  const [tab, setTab] = useState(0);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('ALL');
  const [selected, setSelected] = useState<
    SupplierData['orders'][number] | null
  >(null);
  const [supplier, setSupplier] = useState<
    SupplierData['suppliers'][number] | null
  >(null);
  const [confirmDelete, setConfirmDelete] = useState<
    SupplierData['suppliers'][number] | null
  >(null);
  const [modal, setModal] = useState<'po' | 'supplier' | 'payment' | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || lock.current) return;
      if (confirmDelete) {
        setConfirmDelete(null);
        setError('');
      } else if (modal) {
        if (modal === 'supplier') setSupplier(null);
        setModal(null);
        setError('');
      } else if (selected) {
        setSelected(null);
      } else if (supplier) {
        setSupplier(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmDelete, modal, selected, supplier]);

  const orders = useMemo(
    () =>
      data.orders.filter(
        (row) =>
          (tab === 1 ? Number(row.balanceDue) > 0 : true) &&
          (status === 'ALL' || row.status === status) &&
          (!query ||
            [row.poNo, row.supplierName, row.supplierPhone].some((v) =>
              v.toLowerCase().includes(query.toLowerCase()),
            )),
      ),
    [data.orders, tab, status, query],
  );

  const total = lines.reduce(
    (sum, line) => sum + Number(line.pcs || 0) * Number(line.unitCost || 0),
    0,
  );

  const addLine = () => {
    const v = data.variants[0];
    if (v) {
      setLines((rows) => [
        ...rows,
        {
          variantId: v.id,
          pcs: '1',
          unitCost:
            Number(v.avgCost) > 0 ? v.avgCost : v.defaultCost,
        },
      ]);
    }
  };

  const submitPo = (fd: FormData) => {
    if (lock.current) return;
    if (lines.length === 0) {
      setError(t.addItemHint);
      return;
    }
    lock.current = true;
    setError('');
    const rawMethod = String(fd.get('method') ?? '').trim();
    const paymentMethod =
      rawMethod === 'CASH' || rawMethod === 'KBZPAY' || rawMethod === 'AYAPAY'
        ? rawMethod
        : undefined;
    const action = createPurchaseOrder({
      supplierId: String(fd.get('supplier')),
      poDate: new Date(String(fd.get('date'))),
      items: lines.map((line) => ({
        variantId: line.variantId,
        pcs: Number(line.pcs || 0),
        unitCost: Number(line.unitCost || 0),
      })),
      initialPayment: Number(fd.get('payment') || 0),
      paymentMethod,
      note: String(fd.get('note') || ''),
    });
    startTransition(() => {
      void action
        .then((res) => {
          if (!res.ok) {
            setError(res.error);
            return;
          }
          setModal(null);
          setLines([]);
          router.refresh();
        })
        .catch((e: unknown) =>
          setError(e instanceof Error ? e.message : 'Unable to save'),
        )
        .finally(() => {
          lock.current = false;
        });
    });
  };

  const submitSupplier = (fd: FormData) => {
    if (lock.current) return;
    lock.current = true;
    setError('');
    const payload = {
      name: String(fd.get('name')),
      phone: String(fd.get('phone') || ''),
      address: String(fd.get('address') || ''),
      note: String(fd.get('note') || ''),
    };
    const action = supplier
      ? updateSupplier({ ...payload, supplierId: supplier.id })
      : createSupplier(payload);
    startTransition(() => {
      void action
        .then((res) => {
          if (!res.ok) {
            setError(res.error);
            return;
          }
          setModal(null);
          setSupplier(null);
          router.refresh();
        })
        .catch((e: unknown) =>
          setError(e instanceof Error ? e.message : 'Unable to save'),
        )
        .finally(() => {
          lock.current = false;
        });
    });
  };

  const handleDeleteSupplier = () => {
    if (!confirmDelete || lock.current) return;
    lock.current = true;
    setError('');
    startTransition(() => {
      void deleteSupplier(confirmDelete.id)
        .then((res) => {
          if (!res.ok) {
            setError(res.error);
            return;
          }
          setConfirmDelete(null);
          setSupplier(null);
          router.refresh();
        })
        .catch((e: unknown) =>
          setError(e instanceof Error ? e.message : 'Unable to delete'),
        )
        .finally(() => {
          lock.current = false;
        });
    });
  };

  const submitPayment = (fd: FormData) => {
    if (lock.current || !selected) return;
    lock.current = true;
    setError('');
    startTransition(() => {
      void recordSupplierPayment({
        purchaseOrderId: selected.id,
        paymentDate: new Date(String(fd.get('date'))),
        amount: Number(fd.get('amount')),
        method: String(fd.get('method')) as 'CASH' | 'KBZPAY' | 'AYAPAY',
        note: String(fd.get('note') || ''),
      })
        .then((res) => {
          if (!res.ok) {
            setError(res.error);
            return;
          }
          setModal(null);
          setSelected(null);
          router.refresh();
        })
        .catch((e: unknown) =>
          setError(e instanceof Error ? e.message : 'Unable to save'),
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
          <h1 className="font-display text-2xl font-bold text-primary sm:text-3xl">{t.title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RefreshButton locale={locale} />
          <button
            type="button"
            onClick={() => {
              setError('');
              setModal('po');
            }}
            className="min-h-11 rounded-md bg-primary px-4 text-sm text-white hover:bg-primary-hover"
          >
            {t.newPo}
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="ui-card p-4">
          <p className="text-xs font-medium text-steel">{t.suppliers}</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-primary">
            {data.summary.supplierCount}
          </p>
        </div>
        <div
          className={`ui-card p-4 ${
            data.summary.openOrders > 0 ? 'border-warning/30 bg-tint-peach/20' : 'border-success/25 bg-tint-mint/20'
          }`}
        >
          <p className="text-xs font-medium text-steel">{t.openPos}</p>
          <p
            className={`mt-2 text-2xl font-semibold tabular-nums ${
              data.summary.openOrders > 0 ? 'text-[#793400]' : 'text-[#0e6b22]'
            }`}
          >
            {data.summary.openOrders}
          </p>
        </div>
        <div
          className={`ui-card p-4 ${
            Number(data.summary.balanceDue) > 0 ? 'border-error/30 bg-tint-rose/20' : 'border-success/25 bg-tint-mint/20'
          }`}
        >
          <p className="text-xs font-medium text-steel">{t.balanceDue}</p>
          <p
            className={`mt-2 text-2xl font-semibold tabular-nums ${
              Number(data.summary.balanceDue) > 0 ? 'text-[#9b1c1c]' : 'text-[#0e6b22]'
            }`}
          >
            {money(data.summary.balanceDue)}
          </p>
        </div>
        <div className="ui-hero-card p-4">
          <p className="text-xs font-medium text-white/75">{t.totalPurchased}</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums">
            {money(data.summary.purchased)}
          </p>
        </div>
      </div>

      <div className="flex overflow-x-auto border-b border-hairline">
        {[t.tabOrders, t.tabPayables, t.tabSuppliers].map((label, index) => (
          <button
            key={label}
            type="button"
            onClick={() => setTab(index)}
            className={`min-h-11 whitespace-nowrap border-b-2 px-4 text-sm ${
              tab === index
                ? 'border-primary text-primary'
                : 'border-transparent text-steel'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab < 2 ? (
        <>
          <div className="flex flex-wrap gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPo}
              className="h-11 min-w-[200px] flex-1 rounded-md border border-hairline-strong bg-canvas px-3 text-sm"
            />
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="h-11 rounded-md border border-hairline-strong bg-canvas px-3 text-sm"
            >
              <option value="ALL">{t.allStatuses}</option>
              <option value="UNPAID">UNPAID</option>
              <option value="PARTIAL">PARTIAL</option>
              <option value="PAID">PAID</option>
            </select>
          </div>

          <div className="ui-card overflow-hidden">
            {orders.map((row) => (
              <button
                type="button"
                key={row.id}
                onClick={() => setSelected(row)}
                className="flex w-full flex-wrap items-center justify-between gap-3 border-b border-hairline-soft p-4 text-left transition hover:bg-surface-soft"
              >
                <div>
                  <p className="font-mono text-xs">{row.poNo}</p>
                  <p className="mt-1 text-sm font-medium">{row.supplierName}</p>
                  <p className="text-xs text-steel">
                    {formatDateOnly(row.date)} ·{' '}
                    {row.items.reduce((sum, item) => sum + item.pcs, 0)} pcs
                  </p>
                </div>
                <span
                  className={`rounded-md px-2.5 py-0.5 text-xs font-medium ${
                    row.status === 'PAID'
                      ? 'badge-safe'
                      : row.status === 'PARTIAL'
                        ? 'badge-warn'
                        : 'badge-danger'
                  }`}
                >
                  {row.status}
                </span>
                <span className="tabular-nums">{money(row.totalAmount)}</span>
                <span
                  className={`font-semibold tabular-nums ${
                    Number(row.balanceDue) > 0 ? 'text-[#9b1c1c]' : 'text-[#0e6b22]'
                  }`}
                >
                  {money(row.balanceDue)}
                </span>
              </button>
            ))}
            {orders.length === 0 && (
              <p className="p-10 text-center text-sm text-steel">{t.noOrders}</p>
            )}
          </div>
        </>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {data.suppliers
            .filter(
              (row) =>
                !query ||
                row.name.toLowerCase().includes(query.toLowerCase()) ||
                row.phone.includes(query),
            )
            .map((row) => (
              <div
                key={row.id}
                className="ui-card flex flex-col justify-between p-4"
              >
                <button
                  type="button"
                  onClick={() => setSupplier(row)}
                  className="w-full text-left"
                >
                  <div className="flex justify-between gap-2">
                    <span className="font-medium text-ink">{row.name}</span>
                    <span
                      className={`text-sm font-semibold tabular-nums ${
                        Number(row.balanceDue) > 0
                          ? 'text-[#9b1c1c]'
                          : 'text-[#0e6b22]'
                      }`}
                    >
                      {money(row.balanceDue)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-steel">
                    {[row.phone, row.address].filter(Boolean).join(' · ') || '—'}
                  </p>
                </button>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-hairline-soft pt-3">
                  <p className="text-xs text-steel">
                    {row.poCount} POs · {t.purchased}{' '}
                    {money(row.totalPurchased)} · {t.paid}{' '}
                    {money(row.totalPaid)}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSupplier(row);
                        setError('');
                        setModal('supplier');
                      }}
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-hairline-strong bg-canvas px-2.5 text-xs font-medium text-charcoal transition hover:bg-surface"
                      title={t.editSupplier}
                    >
                      <Pencil size={12} />
                      {t.edit}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setConfirmDelete(row);
                      }}
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-error/25 bg-canvas px-2.5 text-xs font-medium text-[#9b1c1c] transition hover:bg-tint-rose"
                      title={t.delete}
                    >
                      <Trash2 size={12} />
                      {t.delete}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          <button
            type="button"
            onClick={() => {
              setSupplier(null);
              setError('');
              setModal('supplier');
            }}
            className="min-h-20 rounded-lg border border-dashed border-hairline-strong text-sm hover:bg-surface"
          >
            {t.addSupplier}
          </button>
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-primary/30 sm:items-center sm:p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-xl bg-canvas p-5 sm:rounded-lg">
            <div className="flex justify-between gap-3">
              <div>
                <p className="font-mono text-xs">{selected.poNo}</p>
                <h2 className="text-xl font-semibold">
                  {selected.supplierName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="min-h-11 px-3 text-xl text-steel hover:bg-surface"
              >
                ×
              </button>
            </div>
            {selected.items.map((item) => (
              <div
                key={item.id}
                className="mt-3 flex justify-between border-b border-hairline-soft pb-3 text-sm"
              >
                <span>
                  {item.itemCode} ·{' '}
                  {locale === 'mm' ? item.nameMm : item.nameEn}
                  <small className="block text-steel">
                    {item.colorSize} · {item.pcs} pcs × {money(item.unitCost)}
                  </small>
                </span>
                <span className="tabular-nums">{money(item.lineTotal)}</span>
              </div>
            ))}
            <div className="mt-5 grid grid-cols-3 gap-3 text-sm">
              <span>
                {t.total}
                <b className="block tabular-nums">
                  {money(selected.totalAmount)}
                </b>
              </span>
              <span>
                {t.paid}
                <b className="block tabular-nums">
                  {money(selected.paidAmount)}
                </b>
              </span>
              <span>
                {t.due}
                <b className="block tabular-nums text-warning">
                  {money(selected.balanceDue)}
                </b>
              </span>
            </div>

            {selected.payments.length > 0 ? (
              <div className="mt-5 border-t border-hairline pt-4">
                <h3 className="text-sm font-medium">{t.paymentHistory}</h3>
                {selected.payments.map((payment, index) => (
                  <p
                    key={`${payment.date}-${index}`}
                    className="mt-2 flex justify-between gap-3 text-sm"
                  >
                    <span className="text-steel">
                      {payment.method} ·{' '}
                      {formatDateOnly(payment.date)}
                      {payment.note ? ` · ${payment.note}` : ''}
                    </span>
                    <span className="tabular-nums">{money(payment.amount)}</span>
                  </p>
                ))}
              </div>
            ) : null}

            {Number(selected.balanceDue) > 0 && (
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setModal('payment');
                }}
                className="mt-5 min-h-11 rounded-md bg-primary px-4 text-sm text-white hover:bg-primary-hover"
              >
                {t.recordPayment}
              </button>
            )}
          </div>
        </div>
      )}

      {supplier && !modal && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-primary/30 sm:items-center sm:p-4">
          <div className="w-full max-w-lg rounded-t-xl bg-canvas p-5 sm:rounded-lg">
            <div className="flex justify-between gap-3">
              <h2 className="text-xl font-semibold">{supplier.name}</h2>
              <button
                type="button"
                onClick={() => setSupplier(null)}
                className="min-h-11 px-3 text-xl text-steel hover:bg-surface"
              >
                ×
              </button>
            </div>
            <p className="mt-2 text-sm text-steel">
              {[supplier.phone, supplier.address].filter(Boolean).join(' · ') ||
                '—'}
            </p>
            <p className="mt-4 text-sm">
              {t.purchased} {money(supplier.totalPurchased)} · {t.paid}{' '}
              {money(supplier.totalPaid)} · {t.due} {money(supplier.balanceDue)}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setModal('supplier');
                }}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-md bg-primary px-4 text-sm text-white hover:bg-primary-hover"
              >
                <Pencil size={14} />
                {t.editSupplier}
              </button>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setConfirmDelete(supplier);
                }}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-md border border-error/30 bg-canvas px-4 text-sm font-medium text-[#9b1c1c] transition hover:bg-tint-rose"
              >
                <Trash2 size={14} />
                {t.delete}
              </button>
            </div>
          </div>
        </div>
      )}

      {modal && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-primary/35 backdrop-blur-[1px] sm:items-center sm:p-4">
          <form
            key={`${modal}-${supplier?.id ?? selected?.id ?? 'new'}`}
            action={
              modal === 'po'
                ? submitPo
                : modal === 'supplier'
                  ? submitSupplier
                  : submitPayment
            }
            className="max-h-[90dvh] w-full max-w-xl space-y-3 overflow-y-auto rounded-t-xl bg-canvas p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-lg sm:pb-5"
          >
            <h2 className="text-xl font-semibold">
              {modal === 'po'
                ? t.newPo
                : modal === 'supplier'
                  ? supplier
                    ? t.editSupplier
                    : t.addSupplierTitle
                  : t.recordPaymentTitle}
            </h2>

            {modal === 'supplier' ? (
              <>
                <input
                  name="name"
                  required
                  maxLength={160}
                  defaultValue={supplier?.name ?? ''}
                  placeholder={t.supplierName}
                  className="h-11 w-full rounded-md border border-hairline-strong px-3"
                />
                <input
                  name="phone"
                  maxLength={40}
                  defaultValue={supplier?.phone ?? ''}
                  placeholder={t.phone}
                  className="h-11 w-full rounded-md border border-hairline-strong px-3"
                />
                <input
                  name="address"
                  maxLength={500}
                  defaultValue={supplier?.address ?? ''}
                  placeholder={t.address}
                  className="h-11 w-full rounded-md border border-hairline-strong px-3"
                />
                <input
                  name="note"
                  maxLength={500}
                  defaultValue={supplier?.note ?? ''}
                  placeholder={t.note}
                  className="h-11 w-full rounded-md border border-hairline-strong px-3"
                />
              </>
            ) : modal === 'payment' ? (
              <>
                <input
                  name="date"
                  type="date"
                  required
                  defaultValue={todayLocalIso()}
                  className="h-11 w-full rounded-md border border-hairline-strong px-3"
                />
                <NumberInput
                  name="amount"
                  min="1"
                  step="any"
                  max={selected?.balanceDue}
                  defaultValue={selected?.balanceDue}
                  required
                  placeholder={t.amount}
                  className="h-11 w-full rounded-md border border-hairline-strong px-3 tabular-nums"
                />
                <select
                  name="method"
                  className="h-11 w-full rounded-md border border-hairline-strong px-3"
                >
                  <option value="CASH">Cash</option>
                  <option value="KBZPAY">KBZPay</option>
                  <option value="AYAPAY">AYA Pay</option>
                </select>
                <input
                  name="note"
                  maxLength={240}
                  placeholder={t.note}
                  className="h-11 w-full rounded-md border border-hairline-strong px-3"
                />
              </>
            ) : data.suppliers.length === 0 ? (
              <p className="rounded-md bg-tint-peach p-3 text-sm text-[#793400]">
                {t.noSuppliersHint}
              </p>
            ) : (
              <>
                <select
                  name="supplier"
                  required
                  className="h-11 w-full rounded-md border border-hairline-strong px-3"
                >
                  {data.suppliers.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name}
                    </option>
                  ))}
                </select>
                <input
                  name="date"
                  type="date"
                  required
                  defaultValue={todayLocalIso()}
                  className="h-11 w-full rounded-md border border-hairline-strong px-3"
                />
                <div className="rounded-md border border-hairline p-3">
                  <div className="flex justify-between">
                    <span className="text-sm font-medium">
                      {t.items} · {money(String(total))}
                    </span>
                    <button
                      type="button"
                      onClick={addLine}
                      className="text-sm font-medium text-link-blue hover:underline"
                    >
                      {t.addLine}
                    </button>
                  </div>
                  {lines.map((line, index) => (
                    <div
                      key={index}
                      className="mt-2 grid grid-cols-[1fr_68px_96px_36px] gap-2"
                    >
                      <select
                        value={line.variantId}
                        onChange={(e) => {
                          const nextVariant = data.variants.find(
                            (v) => v.id === e.target.value,
                          );
                          setLines((rows) =>
                            rows.map((r, i) =>
                              i === index
                                ? {
                                    ...r,
                                    variantId: e.target.value,
                                    unitCost: nextVariant
                                      ? Number(nextVariant.avgCost) > 0
                                        ? nextVariant.avgCost
                                        : nextVariant.defaultCost
                                      : r.unitCost,
                                  }
                                : r,
                            ),
                          );
                        }}
                        className="h-10 min-w-0 rounded-md border border-hairline-strong px-2 text-xs"
                      >
                        {data.variants.map((row) => (
                          <option key={row.id} value={row.id}>
                            {row.itemCode}
                          </option>
                        ))}
                      </select>
                      <NumberInput
                        value={line.pcs}
                        onChange={(e) =>
                          setLines((rows) =>
                            rows.map((r, i) =>
                              i === index
                                ? { ...r, pcs: e.target.value }
                                : r,
                            ),
                          )
                        }
                        min="1"
                        className="h-10 rounded-md border border-hairline-strong px-2 text-sm tabular-nums"
                      />
                      <NumberInput
                        value={line.unitCost}
                        onChange={(e) =>
                          setLines((rows) =>
                            rows.map((r, i) =>
                              i === index
                                ? { ...r, unitCost: e.target.value }
                                : r,
                            ),
                          )
                        }
                        min="0"
                        step="any"
                        className="h-10 rounded-md border border-hairline-strong px-2 text-sm tabular-nums"
                      />
                      <button
                        type="button"
                        aria-label="Remove line"
                        onClick={() =>
                          setLines((rows) => rows.filter((_, i) => i !== index))
                        }
                        className="flex h-10 items-center justify-center rounded-md border border-hairline text-steel hover:bg-surface"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
                <NumberInput
                  name="payment"
                  min="0"
                  step="any"
                  placeholder={t.initialPayment}
                  className="h-11 w-full rounded-md border border-hairline-strong px-3 tabular-nums"
                />
                <select
                  name="method"
                  className="h-11 w-full rounded-md border border-hairline-strong px-3"
                >
                  <option value="">{t.payMethodOptional}</option>
                  <option value="CASH">Cash</option>
                  <option value="KBZPAY">KBZPay</option>
                  <option value="AYAPAY">AYA Pay</option>
                </select>
                <input
                  name="note"
                  maxLength={500}
                  placeholder={t.note}
                  className="h-11 w-full rounded-md border border-hairline-strong px-3"
                />
              </>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  if (modal === 'supplier') setSupplier(null);
                  setModal(null);
                  setError('');
                }}
                className="min-h-11 flex-1 rounded-md border border-hairline-strong"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={
                  pending || (modal === 'po' && data.suppliers.length === 0)
                }
                className="min-h-11 flex-1 rounded-md bg-primary text-white disabled:opacity-60"
              >
                {pending ? t.saving : t.save}
              </button>
            </div>
            {error && <p className="text-sm text-error">{error}</p>}
          </form>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-primary/40 sm:items-center sm:p-4">
          <div className="w-full max-w-md space-y-4 rounded-t-xl border border-hairline bg-canvas p-5 shadow-xl sm:rounded-lg">
            <h2 className="text-lg font-semibold text-primary">
              {t.confirmDeleteTitle}
            </h2>
            <div className="flex items-start gap-3 rounded-lg border border-error/25 bg-tint-rose/60 p-3.5 text-[#9b1c1c]">
              <AlertTriangle size={18} className="mt-0.5 shrink-0" />
              <div className="min-w-0 text-sm">
                <p className="font-semibold">{confirmDelete.name}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#7f1d1d]">
                  {t.confirmDeleteSupplier}
                </p>
              </div>
            </div>
            {error ? (
              <p className="rounded-md border border-error/30 bg-tint-rose px-3 py-2 text-xs font-medium text-[#9b1c1c]">
                {error}
              </p>
            ) : null}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmDelete(null);
                  setError('');
                }}
                className="min-h-11 rounded-md border border-hairline-strong px-4 text-sm font-medium text-charcoal hover:bg-surface"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={handleDeleteSupplier}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-md bg-error px-5 text-sm font-medium text-white transition hover:bg-[#c92a2a] disabled:opacity-60"
              >
                <Trash2 size={15} />
                {pending ? t.deleting : t.delete}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
