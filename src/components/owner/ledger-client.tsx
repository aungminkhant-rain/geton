'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Pencil, Trash2 } from 'lucide-react';
import {
  deleteManualLedgerEntry,
  recordAccountTransfer,
  recordManualLedgerEntry,
  updateManualLedgerEntry,
} from '@/actions/owner-finance.actions';
import { NumberInput } from '@/components/shared/number-input';
import { RefreshButton } from '@/components/shared/refresh-button';
import type { FinanceData } from '@/lib/finance-data';
import { formatDateOnly } from '@/lib/format';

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
    editManualTitle: 'Edit manual ledger entry',
    transferTitle: 'Account transfer',
    amount: 'Amount',
    subjectPlaceholder: 'Subject / note',
    edit: 'Edit',
    delete: 'Delete',
    deleting: 'Deleting…',
    confirmDeleteTitle: 'Confirm permanent delete',
    confirmDeleteBody:
      'Delete this manual ledger entry? Running balances for this account will be recalculated automatically. Entries in locked accounting periods cannot be deleted.',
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
    editManualTitle: 'ငွေစာရင်းမှတ်တမ်းပြင်ရန်',
    transferTitle: 'အကောင့်အချင်းချင်း လွှဲပြောင်းရန်',
    amount: 'ပမာဏ',
    subjectPlaceholder: 'အကြောင်းအရာ / မှတ်ချက်',
    edit: 'ပြင်ရန်',
    delete: 'ဖျက်မည်',
    deleting: 'ဖျက်နေသည်…',
    confirmDeleteTitle: 'အပြီးဖျက်ရန် အတည်ပြုပါ',
    confirmDeleteBody:
      'ဤလက်ဖြင့်ထည့်ထားသော ငွေစာရင်းမှတ်တမ်းကို ဖျက်မည်လား? အကောင့်လက်ကျန်ငွေကို အလိုအလျောက် ပြန်တွက်ပေးပါမည်။ ပိတ်ထားသော စာရင်းကာလအတွင်းရှိ မှတ်တမ်းများကို မဖျက်နိုင်ပါ။',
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
  const [editingRow, setEditingRow] = useState<
    FinanceData['rows'][number] | null
  >(null);
  const [confirmDelete, setConfirmDelete] = useState<
    FinanceData['rows'][number] | null
  >(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  useEffect(() => {
    if (!mode && !confirmDelete) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !lock.current) {
        setMode(null);
        setEditingRow(null);
        setConfirmDelete(null);
        setError('');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, confirmDelete]);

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
        ? editingRow
          ? updateManualLedgerEntry({
              entryId: editingRow.id,
              entryDate: new Date(String(values.get('date'))),
              account: String(values.get('account')) as
                | 'KBZPAY'
                | 'AYAPAY'
                | 'CASH',
              direction: String(values.get('direction')) as 'IN' | 'OUT',
              amount: Number(values.get('amount')),
              subject: String(values.get('subject')),
            })
          : recordManualLedgerEntry({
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
        .then((res) => {
          if (!res.ok) {
            setError(res.error);
            return;
          }
          setMode(null);
          setEditingRow(null);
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

  const handleDelete = () => {
    if (!confirmDelete || lock.current) return;
    lock.current = true;
    setError('');
    startTransition(() => {
      void deleteManualLedgerEntry(confirmDelete.id)
        .then((res) => {
          if (!res.ok) {
            setError(res.error);
            return;
          }
          setConfirmDelete(null);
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-steel">{t.eyebrow}</p>
          <h1 className="font-display text-2xl font-bold text-primary sm:text-3xl">{t.title}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <RefreshButton locale={locale} compact />
          <button
            type="button"
            onClick={() => {
              setError('');
              setEditingRow(null);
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
              setEditingRow(null);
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
        <div className="hidden grid-cols-[1fr_0.9fr_2fr_1fr_1fr_1fr_1fr_76px] gap-3 bg-surface px-4 py-3 text-xs font-semibold text-steel md:grid">
          <span>{t.date}</span>
          <span>{t.account}</span>
          <span>{t.subject}</span>
          <span>{t.source}</span>
          <span className="text-right">{t.in}</span>
          <span className="text-right">{t.out}</span>
          <span className="text-right">{t.total}</span>
          <span />
        </div>
        {rows.map((row) => (
          <div
            key={row.id}
            className="border-b border-hairline-soft p-4 last:border-b-0"
          >
            <div className="hidden grid-cols-[1fr_0.9fr_2fr_1fr_1fr_1fr_1fr_76px] items-center gap-3 md:grid">
              <span className="text-sm">
                {formatDateOnly(row.date)}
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
              <div className="flex justify-end gap-1">
                {row.source === 'MANUAL' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setEditingRow(row);
                        setMode('manual');
                      }}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-hairline bg-canvas text-charcoal transition hover:bg-surface"
                      title={t.edit}
                      aria-label={t.edit}
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setConfirmDelete(row);
                      }}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-error/25 bg-canvas text-[#9b1c1c] transition hover:bg-tint-rose"
                      title={t.delete}
                      aria-label={t.delete}
                    >
                      <Trash2 size={13} />
                    </button>
                  </>
                ) : null}
              </div>
            </div>

            <div className="space-y-2 md:hidden">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">{row.subject}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-steel">
                    <span>{formatDateOnly(row.date)}</span>
                    <span>·</span>
                    <span className="font-medium text-charcoal">
                      {row.account}
                    </span>
                    <span className="rounded-sm bg-tint-gray px-1.5 py-0.5 text-[10px] font-medium text-slate">
                      {row.source}
                    </span>
                  </p>
                </div>
                <span
                  className={`shrink-0 text-sm font-semibold tabular-nums ${
                    Number(row.inAmount) > 0
                      ? 'text-[#0e6b22]'
                      : 'text-[#9b1c1c]'
                  }`}
                >
                  {Number(row.inAmount) > 0
                    ? `+${money(row.inAmount)}`
                    : `-${money(row.outAmount)}`}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                <span className="text-steel">
                  {t.total}:{' '}
                  <b className="tabular-nums text-ink">
                    {money(row.runningBalance)}
                  </b>
                </span>
                {row.source === 'MANUAL' ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setEditingRow(row);
                        setMode('manual');
                      }}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-hairline bg-canvas text-charcoal"
                      title={t.edit}
                      aria-label={t.edit}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setConfirmDelete(row);
                      }}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-error/25 bg-canvas text-[#9b1c1c]"
                      title={t.delete}
                      aria-label={t.delete}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        ))}
        {rows.length === 0 ? (
          <p className="p-10 text-center text-sm text-steel">{t.noRows}</p>
        ) : null}
      </div>

      {mode && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-primary/35 backdrop-blur-[1px] sm:items-center sm:p-4">
          <form
            key={editingRow?.id ?? mode}
            action={submit}
            className="max-h-[90dvh] w-full max-w-lg space-y-3 overflow-y-auto rounded-t-xl bg-canvas p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-lg sm:pb-5"
          >
            <h2 className="text-xl font-semibold">
              {mode === 'manual'
                ? editingRow
                  ? t.editManualTitle
                  : t.manualTitle
                : t.transferTitle}
            </h2>
            <input
              name="date"
              type="date"
              required
              defaultValue={
                editingRow ? editingRow.date.slice(0, 10) : todayLocalIso()
              }
              className="h-11 w-full rounded-md border border-hairline-strong px-3"
            />
            <select
              name={mode === 'manual' ? 'account' : 'from'}
              defaultValue={editingRow?.account ?? 'CASH'}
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
                defaultValue={
                  editingRow
                    ? Number(editingRow.inAmount) > 0
                      ? 'IN'
                      : 'OUT'
                    : 'IN'
                }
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
              defaultValue={
                editingRow
                  ? Number(editingRow.inAmount) > 0
                    ? editingRow.inAmount
                    : editingRow.outAmount
                  : ''
              }
              placeholder={t.amount}
              className="h-11 w-full rounded-md border border-hairline-strong px-3 tabular-nums"
            />
            <input
              name="subject"
              required={mode === 'manual'}
              maxLength={240}
              defaultValue={editingRow?.subject ?? ''}
              placeholder={t.subjectPlaceholder}
              className="h-11 w-full rounded-md border border-hairline-strong px-3"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode(null);
                  setEditingRow(null);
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

      {confirmDelete && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-primary/40 sm:items-center sm:p-4">
          <div className="w-full max-w-md space-y-4 rounded-t-xl border border-hairline bg-canvas p-5 shadow-xl sm:rounded-lg">
            <h2 className="text-lg font-semibold text-primary">
              {t.confirmDeleteTitle}
            </h2>
            <div className="flex items-start gap-3 rounded-lg border border-error/25 bg-tint-rose/60 p-3.5 text-[#9b1c1c]">
              <AlertTriangle size={18} className="mt-0.5 shrink-0" />
              <div className="min-w-0 text-sm">
                <p className="font-semibold">
                  {confirmDelete.subject} (
                  {Number(confirmDelete.inAmount) > 0
                    ? `+${money(confirmDelete.inAmount)}`
                    : `-${money(confirmDelete.outAmount)}`}
                  )
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#7f1d1d]">
                  {t.confirmDeleteBody}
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
                onClick={handleDelete}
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
