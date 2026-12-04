'use client';

import { useEffect, useRef, useState } from 'react';
import { processSaleReturn } from '@/actions/sales.actions';
import { NumberInput } from '@/components/shared/number-input';

type Sale = {
  id: string;
  invoiceNo: string;
  paidAmount: string;
  refundableBalance?: string;
  items: Array<{
    variantId: string;
    itemCode: string;
    nameEn: string;
    pcs: number;
    actualUnitPrice: string;
  }>;
};
type Variant = {
  variantId: string;
  itemCode: string;
  nameEn: string;
  currentPcs: number;
  defaultPrice: string;
};
type Props = {
  sale: Sale;
  variants: Variant[];
  onClose: () => void;
  locale: 'en' | 'mm';
};

const copy = {
  en: {
    title: 'Exchange / Refund',
    refund: 'Refund',
    exchange: 'Exchange',
    returnedItem: 'Returned item',
    max: 'max',
    quantity: 'Quantity',
    replacement: 'Replacement',
    replacementQty: 'Replacement qty',
    unitPrice: 'Unit price',
    even: 'Even swap',
    customerPays: 'Customer pays',
    shopRefunds: 'Shop refunds',
    refundAmount: 'Refund amount',
    reason: 'Reason',
    reasonExchange: 'Size/item exchange',
    reasonRefund: 'Customer refund',
    confirm: 'Confirm',
    saving: 'Saving…',
    close: 'Close',
  },
  mm: {
    title: 'ပြန်လဲ / ငွေပြန်',
    refund: 'ငွေပြန်',
    exchange: 'ပြန်လဲ',
    returnedItem: 'ပြန်လဲမည့် ပစ္စည်း',
    max: 'အများဆုံး',
    quantity: 'အရေအတွက်',
    replacement: 'အစားထိုး ပစ္စည်း',
    replacementQty: 'အစားထိုး အရေအတွက်',
    unitPrice: 'တစ်ခုဈေး',
    even: 'ဈေးတူလဲလှယ်',
    customerPays: 'ဝယ်သူ ပေးရန်',
    shopRefunds: 'ဆိုင် ပြန်အမ်းရန်',
    refundAmount: 'ပြန်အမ်းငွေ',
    reason: 'အကြောင်းရင်း',
    reasonExchange: 'အရွယ်/ပစ္စည်း လဲလှယ်မှု',
    reasonRefund: 'ဝယ်သူ ငွေပြန်တောင်းမှု',
    confirm: 'အတည်ပြုမည်',
    saving: 'သိမ်းဆည်းနေသည်…',
    close: 'ပိတ်မည်',
  },
} as const;

export default function SaleReturnModal({ sale, variants, onClose, locale }: Props) {
  const t = copy[locale];
  const [mode, setMode] = useState<'EXCHANGE' | 'REFUND'>('REFUND');
  const [returned, setReturned] = useState(sale.items[0]?.variantId ?? '');
  const [qty, setQty] = useState('1');
  const [replacement, setReplacement] = useState(variants.find((v) => v.currentPcs > 0)?.variantId ?? '');
  const [replacementQty, setReplacementQty] = useState('1');
  const [price, setPrice] = useState(
    variants.find((v) => v.variantId === replacement)?.defaultPrice ?? '0',
  );
  const maxRefundable = sale.refundableBalance ?? sale.paidAmount;
  const [refund, setRefund] = useState(maxRefundable);
  const [method, setMethod] = useState<'CASH' | 'KBZPAY' | 'AYAPAY'>('CASH');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const lock = useRef(false);

  const returnedLine = sale.items.find((item) => item.variantId === returned);
  const replacementLine = variants.find((item) => item.variantId === replacement);
  const diff =
    mode === 'EXCHANGE' && returnedLine && replacementLine
      ? Number(price) * Number(replacementQty) - Number(returnedLine.actualUnitPrice) * Number(qty)
      : 0;

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !lock.current) onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  const submit = () => {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setError('');
    processSaleReturn({
      saleId: sale.id,
      type: mode,
      returnedItems: [{ variantId: returned, pcs: Number(qty) }],
      replacementItems:
        mode === 'EXCHANGE' ? [{ variantId: replacement, pcs: Number(replacementQty) }] : [],
      replacementPrices:
        mode === 'EXCHANGE' ? [{ variantId: replacement, unitPrice: Number(price) }] : [],
      refundAmount: mode === 'REFUND' ? Number(refund) : 0,
      method: mode === 'REFUND' || diff !== 0 ? method : undefined,
      reason:
        reason.trim() || (mode === 'EXCHANGE' ? t.reasonExchange : t.reasonRefund),
    })
      .then((res) => {
        if (!res.ok) {
          setError(res.error);
          return;
        }
        onClose();
      })
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : 'Unable to process return');
      })
      .finally(() => {
        lock.current = false;
        setPending(false);
      });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-primary/35 backdrop-blur-[1px] sm:items-center sm:p-4">
      <div className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-t-xl bg-canvas p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-lg sm:pb-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-xs">{sale.invoiceNo}</p>
            <h2 className="text-xl font-semibold leading-relaxed text-primary">{t.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            aria-label={t.close}
            className="min-h-11 min-w-11 shrink-0 rounded-md px-3 text-xl leading-none text-steel hover:bg-surface disabled:opacity-50"
          >
            ×
          </button>
        </div>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => setMode('REFUND')}
            className={`min-h-11 flex-1 rounded-md text-sm font-medium transition ${
              mode === 'REFUND'
                ? 'bg-error text-white'
                : 'border border-hairline-strong text-charcoal hover:bg-surface'
            }`}
          >
            {t.refund}
          </button>
          <button
            type="button"
            onClick={() => setMode('EXCHANGE')}
            className={`min-h-11 flex-1 rounded-md text-sm font-medium transition ${
              mode === 'EXCHANGE'
                ? 'bg-primary text-white'
                : 'border border-hairline-strong text-charcoal hover:bg-surface'
            }`}
          >
            {t.exchange}
          </button>
        </div>

        <label className="mt-4 block text-sm text-steel">
          {t.returnedItem}
          <select
            value={returned}
            onChange={(event) => setReturned(event.target.value)}
            className="mt-1 h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 text-sm"
          >
            {sale.items.map((item) => (
              <option key={item.variantId} value={item.variantId}>
                {item.itemCode} · {item.nameEn} · {t.max} {item.pcs}
              </option>
            ))}
          </select>
        </label>

        <label className="mt-3 block text-sm text-steel">
          {t.quantity}
          <NumberInput
            value={qty}
            onChange={(event) => setQty(event.target.value)}
            min="1"
            max={returnedLine?.pcs}
            className="mt-1 h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 text-sm tabular-nums"
          />
        </label>

        {mode === 'EXCHANGE' ? (
          <>
            <label className="mt-3 block text-sm text-steel">
              {t.replacement}
              <select
                value={replacement}
                onChange={(event) => {
                  setReplacement(event.target.value);
                  setPrice(
                    variants.find((v) => v.variantId === event.target.value)?.defaultPrice ?? '0',
                  );
                }}
                className="mt-1 h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 text-sm"
              >
                {variants
                  .filter((v) => v.currentPcs > 0)
                  .map((item) => (
                    <option key={item.variantId} value={item.variantId}>
                      {item.itemCode} · {item.nameEn} · {item.currentPcs} pcs
                    </option>
                  ))}
              </select>
            </label>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <NumberInput
                value={replacementQty}
                onChange={(event) => setReplacementQty(event.target.value)}
                min="1"
                max={replacementLine?.currentPcs}
                className="h-11 rounded-md border border-hairline-strong bg-canvas px-3 text-sm tabular-nums"
                placeholder={t.replacementQty}
              />
              <NumberInput
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                min="0"
                className="h-11 rounded-md border border-hairline-strong bg-canvas px-3 text-sm tabular-nums"
                placeholder={t.unitPrice}
              />
            </div>
            <p
              className={`mt-3 rounded-md p-3 text-sm ${
                diff < 0 ? 'bg-tint-rose' : diff > 0 ? 'bg-tint-peach' : 'bg-tint-mint'
              }`}
            >
              {diff === 0
                ? t.even
                : diff > 0
                  ? `${t.customerPays} ${diff.toLocaleString('en-US')} Ks`
                  : `${t.shopRefunds} ${Math.abs(diff).toLocaleString('en-US')} Ks`}
            </p>
            {diff !== 0 ? (
              <select
                value={method}
                onChange={(event) => setMethod(event.target.value as typeof method)}
                className="mt-3 h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 text-sm"
              >
                <option value="CASH">Cash</option>
                <option value="KBZPAY">KBZPay</option>
                <option value="AYAPAY">AYA Pay</option>
              </select>
            ) : null}
          </>
        ) : (
          <>
            <label className="mt-3 block text-sm text-steel">
              {t.refundAmount}
              <NumberInput
                value={refund}
                onChange={(event) => setRefund(event.target.value)}
                min="1"
                max={maxRefundable}
                className="mt-1 h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 text-sm tabular-nums"
              />
            </label>
            <select
              value={method}
              onChange={(event) => setMethod(event.target.value as typeof method)}
              className="mt-3 h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 text-sm"
            >
              <option value="CASH">Cash</option>
              <option value="KBZPAY">KBZPay</option>
              <option value="AYAPAY">AYA Pay</option>
            </select>
          </>
        )}

        <input
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          required
          maxLength={500}
          placeholder={t.reason}
          className="mt-3 h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 text-sm"
        />
        {error ? <p className="mt-3 text-sm text-error">{error}</p> : null}
        <button
          type="button"
          disabled={pending || !returned}
          onClick={submit}
          className={`mt-4 min-h-12 w-full rounded-md text-sm font-medium text-white transition disabled:bg-hairline disabled:text-steel ${
            mode === 'REFUND' ? 'bg-error hover:bg-[#c92a2a]' : 'bg-primary hover:bg-primary-hover'
          }`}
        >
          {pending ? t.saving : t.confirm}
        </button>
      </div>
    </div>
  );
}
