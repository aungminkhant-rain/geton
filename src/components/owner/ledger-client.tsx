'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  recordAccountTransfer,
  recordManualLedgerEntry,
} from '@/actions/owner-finance.actions';
import { NumberInput } from '@/components/shared/number-input';
import { RefreshButton } from '@/components/shared/refresh-button';
import type { FinanceData } from '@/lib/finance-data';

type Props = { data: FinanceData; locale: 'en' | 'mm' };

const SOURCES = [
  'OPENING',
  'SALE',
  'SALE_PAYMENT',
  'SALE_REFUND',
  'SUPPLIER_PAYMENT',
  'EXPENSE',
  'TRANSFER_IN',
  'TRANSFER_OUT',
  'MANUAL',
] as const;

const copy = {
  en: {
    eyebrow: 'Owner finance',
    title: 'Payment Ledger',
    manual: 'Manual entry',
    transfer: 'Transfer',
    combined: 'Combined',
    search: 'Search subject',
    allAccounts: 'All accounts',
    allSources: 'All sources',
    date: 'Date',
    account: 'Account',
    subject: 'Subject',
    source: 'Source',
    in: 'In',
    out: 'Out',
    total: 'Total',
    noRows: 'No ledger entries match these filters.',
    manualTitle: 'Manual ledger entry',
    transferTitle: 'Account transfer',
    amount: 'Amount',
    subjectPlaceholder: 'Subject / note',
    cancel: 'Cancel',
    save: 'Save',
    saving: 'Saving…',
  },
  mm: {
    eyebrow: 'ပိုင်ရှင်ဘဏ္ဍာရေး',
    title: 'ငွေစာရင်း',
    manual: 'လက်ဖြင့်ထည့်မည်',
    transfer: 'အကောင့်ပြောင်းမည်',
    combined: 'စုစုပေါင်း',
    search: 'အကြောင်းအရာရှာရန်',
    allAccounts: 'အကောင့်အားလုံး',
    allSources: 'အရင်းအမြစ်အားလုံး',
    date: 'ရက်စွဲ',
    account: 'အကောင့်',
    subject: 'အကြောင်းအရာ',
    source: 'အရင်းအမြစ်',
    in: 'အဝင်',
    out: 'အထွက်',
    total: 'လက်ကျန်',
    noRows: 'ကိုက်ညီသော ငွေစာရင်းမှတ်တမ်း မရှိပါ။',
    manualTitle: 'ငွေစာရင်း လက်ဖြင့်ထည့်သွင်းရန်',
    transferTitle: 'အကောင့်အချင်းချင်း လွှဲပြောင်းရန်',
    amount: 'ပမာဏ',
    subjectPlaceholder: 'အကြောင်းအရာ / မှတ်ချက်',
    cancel: 'မလုပ်တော့ပါ',
    save: 'သိမ်းမည်',
    saving: 'သိမ်းဆည်းနေသည်…',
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

export default function LedgerClient({ data, locale }: Props) {
  const router = useRouter();
  const t = copy[locale];
  const lock = useRef(false);
  const [account, setAccount] = useState('ALL');
  const [source, setSource] = useState('ALL');
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<'manual' | 'transfer' | null>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  useEffect(() => {
    if (!mode) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !lock.current) {
        setMode(null);
        setError('');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode]);

  const rows = useMemo(
    () =>
      data.rows.filter(
        (row) =>
          (account === 'ALL' || row.account === account) &&
          (source === 'ALL' || row.source === source) &&
          (!query || row.subject.toLowerCase().includes(query.toLowerCase())),
      ),
    [data.rows, account, source, query],
  );

  const submit = (values: FormData) => {
    if (lock.current) return;
    lock.current = true;
    setError('');
    const action =
      mode === 'manual'
        ? recordManualLedgerEntry({
            entryDate: new Date(String(values.get('date'))),
            account: String(values.get('account')) as
              | 'KBZPAY'
              | 'AYAPAY'
              | 'CASH',
            direction: String(values.get('direction')) as 'IN' | 'OUT',
            amount: Number(values.get('amount')),
            subject: String(values.get('subject')),
          })
        : recordAccountTransfer({
            entryDate: new Date(String(values.get('date'))),
            fromAccount: String(values.get('from')) as
              | 'KBZPAY'
              | 'AYAPAY'
              | 'CASH',
            toAccount: String(values.get('to')) as 'KBZPAY' | 'AYAPAY' | 'CASH',
            amount: Number(values.get('amount')),
            note: String(values.get('subject') ?? ''),
          });
    startTransition(() => {
      void action
        .then(() => {
          setMode(null);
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
          <h1 className="text-2xl font-semibold text-primary">{t.title}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <RefreshButton locale={locale} compact />
          <button
            type="button"
            onClick={() => {
              setError('');
              setMode('manual');
            }}
            className="min-h-11 rounded-md bg-primary px-4 text-sm text-white hover:bg-primary-hover"
          >
            {t.manual}
          </button>
          <button
            type="button"
            onClick={() => {
              setError('');
              setMode('transfer');
            }}
            className="min-h-11 rounded-md border border-hairline-strong px-4 text-sm hover:bg-surface"
          >
            {t.transfer}
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'KBZPay', value: data.balances.KBZPAY, badge: 'bg-tint-sky text-[#004b8d]' },
          { label: 'AYA Pay', value: data.balances.AYAPAY, badge: 'bg-tint-lavender text-[#391c57]' },
          { label: 'Cash', value: data.balances.CASH, badge: 'bg-tint-cream text-[#523410]' },
          {
            label: t.combined,
            value: String(
              Number(data.balances.KBZPAY) +
                Number(data.balances.AYAPAY) +
                Number(data.balances.CASH),
            ),
            hero: true,
          },
        ].map((card) => (
          <div
            key={card.label}
            className={
              card.hero
                ? 'ui-hero-card p-4'
                : 'ui-card p-4'
            }
          >
            <div className="flex items-center justify-between gap-2">
              <p className={`text-xs font-medium ${card.hero ? 'text-white/75' : 'text-steel'}`}>
                {card.label}
              </p>
              {card.badge ? (
                <span className={`rounded-sm px-2 py-0.5 text-[11px] font-medium ${card.badge}`}>
                  {card.label}
                </span>
              ) : null}
            </div>
            <p
              className={`mt-2 text-xl font-semibold tabular-nums ${
                card.hero
                  ? 'text-white'
                  : Number(card.value) < 0
                    ? 'text-[#9b1c1c]'
                    : 'text-[#0e6b22]'
              }`}
            >
              {money(card.value)}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.search}
          className="h-11 min-w-[220px] flex-1 rounded-md border border-hairline-strong bg-canvas px-3 text-sm"
        />
        <select
          value={account}
          onChange={(e) => setAccount(e.target.value)}
          className="h-11 rounded-md border border-hairline-strong bg-canvas px-3 text-sm"
        >
          <option value="ALL">{t.allAccounts}</option>
          <option value="KBZPAY">KBZPay</option>
          <option value="AYAPAY">AYA Pay</option>
          <option value="CASH">Cash</option>
        </select>
        <select
          value={source}
          onChange={(e) => setSource(e.target.value)}
          className="h-11 rounded-md border border-hairline-strong bg-canvas px-3 text-sm"
        >
          <option value="ALL">{t.allSources}</option>
          {SOURCES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>

      <div className="ui-card overflow-hidden">
        <div className="hidden grid-cols-[1fr_1fr_2fr_1fr_1fr_1fr_1fr] gap-3 bg-surface px-4 py-3 text-xs font-semibold text-steel md:grid">
          <span>{t.date}</span>
          <span>{t.account}</span>
          <span>{t.subject}</span>
          <span>{t.source}</span>
          <span className="text-right">{t.in}</span>
          <span className="text-right">{t.out}</span>
          <span className="text-right">{t.total}</span>
        </div>
        {rows.map((row) => (
          <div
            key={row.id}
            className="grid gap-2 border-b border-hairline-soft p-4 md:grid-cols-[1fr_1fr_2fr_1fr_1fr_1fr_1fr] md:items-center md:gap-3"
          >
            <span className="text-sm">
              {new Date(row.date).toLocaleDateString()}
            </span>
            <span className="text-sm">{row.account}</span>
            <span className="text-sm">{row.subject}</span>
            <span className="text-xs text-steel">{row.source}</span>
            <span className="text-right tabular-nums text-[#0e6b22]">
              {Number(row.inAmount) > 0 ? `+${money(row.inAmount)}` : '—'}
            </span>
            <span className="text-right tabular-nums text-[#9b1c1c]">
              {Number(row.outAmount) > 0 ? `-${money(row.outAmount)}` : '—'}
            </span>
            <span className="text-right font-semibold tabular-nums">
              {money(row.runningBalance)}
            </span>
          </div>
        ))}
        {rows.length === 0 ? (
          <p className="p-10 text-center text-sm text-steel">{t.noRows}</p>
        ) : null}
      </div>

      {mode && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-primary/30 sm:items-center sm:p-4">
          <form
            action={submit}
            className="w-full max-w-lg space-y-3 rounded-t-xl bg-canvas p-5 sm:rounded-lg"
          >
            <h2 className="text-xl font-semibold">
              {mode === 'manual' ? t.manualTitle : t.transferTitle}
            </h2>
            <input
              name="date"
              type="date"
              required
              defaultValue={todayLocalIso()}
              className="h-11 w-full rounded-md border border-hairline-strong px-3"
            />
            <select
              name={mode === 'manual' ? 'account' : 'from'}
              className="h-11 w-full rounded-md border border-hairline-strong px-3"
            >
              <option value="CASH">Cash</option>
              <option value="KBZPAY">KBZPay</option>
              <option value="AYAPAY">AYA Pay</option>
            </select>
            {mode === 'transfer' && (
              <select
                name="to"
                defaultValue="KBZPAY"
                className="h-11 w-full rounded-md border border-hairline-strong px-3"
              >
                <option value="KBZPAY">KBZPay</option>
                <option value="AYAPAY">AYA Pay</option>
                <option value="CASH">Cash</option>
              </select>
            )}
            {mode === 'manual' && (
              <select
                name="direction"
                className="h-11 w-full rounded-md border border-hairline-strong px-3"
              >
                <option value="IN">{t.in} (IN)</option>
                <option value="OUT">{t.out} (OUT)</option>
              </select>
            )}
            <NumberInput
              name="amount"
              min="1"
              step="any"
              required
              placeholder={t.amount}
              className="h-11 w-full rounded-md border border-hairline-strong px-3 tabular-nums"
            />
            <input
              name="subject"
              required={mode === 'manual'}
              maxLength={240}
              placeholder={t.subjectPlaceholder}
              className="h-11 w-full rounded-md border border-hairline-strong px-3"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode(null);
                  setError('');
                }}
                className="min-h-11 flex-1 rounded-md border border-hairline-strong"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={pending}
                className="min-h-11 flex-1 rounded-md bg-primary text-white disabled:opacity-60"
              >
                {pending ? t.saving : t.save}
              </button>
            </div>
            {error && <p className="text-sm text-error">{error}</p>}
          </form>
        </div>
      )}
    </div>
  );
}
