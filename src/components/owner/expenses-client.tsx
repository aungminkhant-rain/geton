'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  createExpenseCategory,
  recordExpense,
  toggleExpenseCategory,
} from '@/actions/owner-finance.actions';
import { NumberInput } from '@/components/shared/number-input';
import { RefreshButton } from '@/components/shared/refresh-button';
import type { FinanceData } from '@/lib/finance-data';

type Props = { data: FinanceData; locale: 'en' | 'mm' };

const copy = {
  en: {
    eyebrow: 'Owner finance',
    title: 'Shop Expenses',
    newCategory: 'New category',
    recordExpense: 'Record expense',
    operatingTotal: 'Operating expenses',
    drawingsTotal: 'Owner drawings',
    expenseCount: 'Entries shown',
    categories: 'Categories',
    search: 'Search subject or category',
    allCategories: 'All categories',
    allAccounts: 'All accounts',
    noRows: 'No expenses found.',
    ownerDrawing: 'Owner drawing',
    ownerDrawingHint: 'Exclude from operating expenses in P&L',
    active: 'Active',
    inactive: 'Inactive',
    newCategoryTitle: 'New expense category',
    recordExpenseTitle: 'Record expense',
    nameEn: 'English name',
    nameMm: 'Myanmar name',
    amount: 'Amount',
    subject: 'Subject / note',
    cancel: 'Cancel',
    save: 'Save',
    saving: 'Saving…',
  },
  mm: {
    eyebrow: 'ပိုင်ရှင်အသုံးစရိတ်',
    title: 'ဆိုင်အသုံးစရိတ်များ',
    newCategory: 'အမျိုးအစားထည့်မည်',
    recordExpense: 'အသုံးစရိတ်မှတ်မည်',
    operatingTotal: 'လုပ်ငန်းအသုံးစရိတ်',
    drawingsTotal: 'ပိုင်ရှင်ထုတ်ယူငွေ',
    expenseCount: 'မှတ်တမ်းအရေအတွက်',
    categories: 'အမျိုးအစားများ',
    search: 'အကြောင်းအရာ သို့မဟုတ် အမျိုးအစား ရှာရန်',
    allCategories: 'အမျိုးအစားအားလုံး',
    allAccounts: 'အကောင့်အားလုံး',
    noRows: 'အသုံးစရိတ် မှတ်တမ်းမရှိပါ။',
    ownerDrawing: 'ပိုင်ရှင်ထုတ်ယူငွေ',
    ownerDrawingHint: 'အရှုံးအမြတ်စာရင်း၏ လုပ်ငန်းစရိတ်မှ ဖယ်ထုတ်မည်',
    active: 'ဖွင့်ထား',
    inactive: 'ပိတ်ထား',
    newCategoryTitle: 'အသုံးစရိတ်အမျိုးအစားအသစ်',
    recordExpenseTitle: 'အသုံးစရိတ်မှတ်တမ်းတင်ရန်',
    nameEn: 'အင်္ဂလိပ်အမည်',
    nameMm: 'မြန်မာအမည်',
    amount: 'ပမာဏ',
    subject: 'အကြောင်းအရာ / မှတ်ချက်',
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

export default function ExpensesClient({ data, locale }: Props) {
  const router = useRouter();
  const t = copy[locale];
  const lock = useRef(false);
  const [category, setCategory] = useState('ALL');
  const [account, setAccount] = useState('ALL');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [newCategory, setNewCategory] = useState(false);
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!open && !newCategory) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !lock.current) {
        setOpen(false);
        setNewCategory(false);
        setError('');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, newCategory]);

  const expenses = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.rows.filter((row) => {
      if (row.source !== 'EXPENSE') return false;
      if (category !== 'ALL' && row.expenseCategoryId !== category) return false;
      if (account !== 'ALL' && row.account !== account) return false;
      if (
        q &&
        ![
          row.subject,
          row.expenseCategoryNameEn ?? '',
          row.expenseCategoryNameMm ?? '',
        ].some((value) => value.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [data.rows, category, account, query]);

  const operatingTotal = expenses
    .filter((row) => !row.isOwnerDrawing)
    .reduce((sum, row) => sum + Number(row.outAmount), 0);
  const drawingsTotal = expenses
    .filter((row) => row.isOwnerDrawing)
    .reduce((sum, row) => sum + Number(row.outAmount), 0);

  const save = (v: FormData) => {
    if (lock.current) return;
    lock.current = true;
    setError('');
    const action = recordExpense({
      entryDate: new Date(String(v.get('date'))),
      expenseCategoryId: String(v.get('category')),
      account: String(v.get('account')) as 'CASH' | 'KBZPAY' | 'AYAPAY',
      amount: Number(v.get('amount')),
      subject: String(v.get('subject')),
    });
    startTransition(() => {
      void action
        .then(() => {
          setOpen(false);
          router.refresh();
        })
        .catch((reason: unknown) => {
          setError(
            reason instanceof Error ? reason.message : 'Unable to record expense',
          );
        })
        .finally(() => {
          lock.current = false;
        });
    });
  };

  const saveCategory = (v: FormData) => {
    if (lock.current) return;
    lock.current = true;
    setError('');
    const action = createExpenseCategory({
      nameEn: String(v.get('nameEn')),
      nameMm: String(v.get('nameMm')),
      isOwnerDrawing: v.get('isOwnerDrawing') === 'on',
    });
    startTransition(() => {
      void action
        .then(() => {
          setNewCategory(false);
          router.refresh();
        })
        .catch((reason: unknown) => {
          setError(
            reason instanceof Error
              ? reason.message
              : 'Unable to create category',
          );
        })
        .finally(() => {
          lock.current = false;
        });
    });
  };

  const handleToggleCategory = (categoryId: string, isActive: boolean) => {
    if (lock.current) return;
    lock.current = true;
    setError('');
    startTransition(() => {
      void toggleExpenseCategory({ categoryId, isActive })
        .then(() => router.refresh())
        .catch((reason: unknown) => {
          setError(
            reason instanceof Error
              ? reason.message
              : 'Unable to update category',
          );
        })
        .finally(() => {
          lock.current = false;
        });
    });
  };

  const activeCategories = data.categories.filter((c) => c.isActive);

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
              setNewCategory(true);
            }}
            className="min-h-11 rounded-md border border-hairline-strong px-4 text-sm hover:bg-surface"
          >
            {t.newCategory}
          </button>
          <button
            type="button"
            disabled={activeCategories.length === 0}
            onClick={() => {
              setError('');
              setOpen(true);
            }}
            className="min-h-11 rounded-md bg-primary px-4 text-sm text-white hover:bg-primary-hover disabled:opacity-60"
          >
            {t.recordExpense}
          </button>
        </div>
      </div>

      {error && !open && !newCategory ? (
        <p className="rounded-md bg-tint-rose px-3 py-2 text-sm text-error">
          {error}
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="ui-card border-error/25 bg-tint-rose/15 p-4">
          <p className="text-xs font-medium text-steel">{t.operatingTotal}</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-[#9b1c1c]">
            {money(String(operatingTotal))}
          </p>
        </div>
        <div className="ui-card p-4">
          <p className="text-xs font-medium text-steel">{t.drawingsTotal}</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-primary">
            {money(String(drawingsTotal))}
          </p>
        </div>
        <div className="ui-card p-4">
          <p className="text-xs font-medium text-steel">{t.expenseCount}</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-ink">
            {expenses.length}
          </p>
        </div>
      </div>

      <div className="ui-card p-4">
        <p className="text-xs font-semibold text-steel">{t.categories}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {data.categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              disabled={pending}
              onClick={() => handleToggleCategory(cat.id, !cat.isActive)}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-md border px-2.5 text-xs ${
                cat.isActive
                  ? 'border-hairline bg-surface-soft text-charcoal hover:bg-surface'
                  : 'border-hairline bg-canvas text-steel line-through opacity-70'
              }`}
            >
              <span>{locale === 'mm' ? cat.nameMm : cat.nameEn}</span>
              {cat.isOwnerDrawing ? (
                <span className="rounded-sm bg-tint-cream px-1.5 py-0.5 text-[10px]">
                  {t.ownerDrawing}
                </span>
              ) : null}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.search}
          className="h-11 min-w-[200px] flex-1 rounded-md border border-hairline-strong bg-canvas px-3 text-sm"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-11 rounded-md border border-hairline-strong bg-canvas px-3 text-sm"
        >
          <option value="ALL">{t.allCategories}</option>
          {data.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {locale === 'mm' ? c.nameMm : c.nameEn}
            </option>
          ))}
        </select>
        <select
          value={account}
          onChange={(e) => setAccount(e.target.value)}
          className="h-11 rounded-md border border-hairline-strong bg-canvas px-3 text-sm"
        >
          <option value="ALL">{t.allAccounts}</option>
          <option value="CASH">Cash</option>
          <option value="KBZPAY">KBZPay</option>
          <option value="AYAPAY">AYA Pay</option>
        </select>
      </div>

      <div className="ui-card overflow-hidden">
        {expenses.map((row) => (
          <div
            key={row.id}
            className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline-soft p-4"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-medium">{row.subject}</p>
                {row.expenseCategoryNameEn ? (
                  <span
                    className={`rounded-md px-2 py-0.5 text-xs ${
                      row.isOwnerDrawing
                        ? 'bg-tint-cream text-charcoal'
                        : 'bg-tint-gray text-charcoal'
                    }`}
                  >
                    {locale === 'mm'
                      ? (row.expenseCategoryNameMm ?? row.expenseCategoryNameEn)
                      : row.expenseCategoryNameEn}
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-xs text-steel">
                {new Date(row.date).toLocaleDateString()} · {row.account}
              </p>
            </div>
            <p className="font-semibold tabular-nums text-[#9b1c1c]">
              -{money(row.outAmount)}
            </p>
          </div>
        ))}
        {expenses.length === 0 && (
          <p className="p-10 text-center text-sm text-steel">{t.noRows}</p>
        )}
      </div>

      {(open || newCategory) && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-primary/30 sm:items-center sm:p-4">
          <form
            action={newCategory ? saveCategory : save}
            className="w-full max-w-lg space-y-3 rounded-t-xl bg-canvas p-5 sm:rounded-lg"
          >
            <h2 className="text-xl font-semibold">
              {newCategory ? t.newCategoryTitle : t.recordExpenseTitle}
            </h2>
            {newCategory ? (
              <>
                <input
                  name="nameEn"
                  required
                  maxLength={120}
                  placeholder={t.nameEn}
                  className="h-11 w-full rounded-md border border-hairline-strong px-3"
                />
                <input
                  name="nameMm"
                  required
                  maxLength={120}
                  placeholder={t.nameMm}
                  className="h-11 w-full rounded-md border border-hairline-strong px-3"
                />
                <label className="flex min-h-11 items-center gap-2 text-sm text-charcoal">
                  <input
                    type="checkbox"
                    name="isOwnerDrawing"
                    className="h-4 w-4"
                  />
                  <span>
                    {t.ownerDrawing}
                    <small className="block text-xs text-steel">
                      {t.ownerDrawingHint}
                    </small>
                  </span>
                </label>
              </>
            ) : (
              <>
                <input
                  name="date"
                  type="date"
                  required
                  defaultValue={todayLocalIso()}
                  className="h-11 w-full rounded-md border border-hairline-strong px-3"
                />
                <select
                  name="category"
                  required
                  className="h-11 w-full rounded-md border border-hairline-strong px-3"
                >
                  {activeCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {locale === 'mm' ? c.nameMm : c.nameEn}
                    </option>
                  ))}
                </select>
                <select
                  name="account"
                  className="h-11 w-full rounded-md border border-hairline-strong px-3"
                >
                  <option value="CASH">Cash</option>
                  <option value="KBZPAY">KBZPay</option>
                  <option value="AYAPAY">AYA Pay</option>
                </select>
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
                  required
                  maxLength={240}
                  placeholder={t.subject}
                  className="h-11 w-full rounded-md border border-hairline-strong px-3"
                />
              </>
            )}
            {error && <p className="text-sm text-error">{error}</p>}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setNewCategory(false);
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
          </form>
        </div>
      )}
    </div>
  );
}
