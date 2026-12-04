'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Pencil, Trash2 } from 'lucide-react';
import {
  createExpenseCategory,
  deleteExpense,
  deleteExpenseCategory,
  recordExpense,
  toggleExpenseCategory,
  updateExpense,
  updateExpenseCategory,
} from '@/actions/owner-finance.actions';
import { NumberInput } from '@/components/shared/number-input';
import { RefreshButton } from '@/components/shared/refresh-button';
import type { FinanceData } from '@/lib/finance-data';
import { formatDateOnly } from '@/lib/format';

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
    editCategoryTitle: 'Edit expense category',
    recordExpenseTitle: 'Record expense',
    editExpenseTitle: 'Edit expense',
    edit: 'Edit',
    delete: 'Delete',
    deleting: 'Deleting…',
    confirmDeleteTitle: 'Confirm permanent delete',
    confirmDeleteExpense:
      'Delete this expense entry? Account running balances will be recalculated automatically. Entries in locked accounting periods cannot be deleted.',
    confirmDeleteCategory:
      'Delete this expense category? Categories with recorded expenses cannot be deleted (deactivate instead).',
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
    editCategoryTitle: 'အသုံးစရိတ်အမျိုးအစားပြင်ရန်',
    recordExpenseTitle: 'အသုံးစရိတ်မှတ်တမ်းတင်ရန်',
    editExpenseTitle: 'အသုံးစရိတ်ပြင်ရန်',
    edit: 'ပြင်ရန်',
    delete: 'ဖျက်မည်',
    deleting: 'ဖျက်နေသည်…',
    confirmDeleteTitle: 'အပြီးဖျက်ရန် အတည်ပြုပါ',
    confirmDeleteExpense:
      'ဤအသုံးစရိတ်မှတ်တမ်းကို ဖျက်မည်လား? အကောင့်လက်ကျန်ငွေကို အလိုအလျောက် ပြန်တွက်ပေးပါမည်။ ပိတ်ထားသော စာရင်းကာလအတွင်းရှိ မှတ်တမ်းများကို မဖျက်နိုင်ပါ။',
    confirmDeleteCategory:
      'ဤအသုံးစရိတ်အမျိုးအစားကို ဖျက်မည်လား? အသုံးစရိတ်မှတ်တမ်းရှိပြီးသော အမျိုးအစားများကို မဖျက်နိုင်ပါ (ပိတ်ထားနိုင်သည်)။',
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
  const [editingExpense, setEditingExpense] = useState<
    FinanceData['rows'][number] | null
  >(null);
  const [editingCategory, setEditingCategory] = useState<
    FinanceData['categories'][number] | null
  >(null);
  const [confirmDelete, setConfirmDelete] = useState<{
    kind: 'expense' | 'category';
    id: string;
    label: string;
    description: string;
  } | null>(null);
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!open && !newCategory && !confirmDelete) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !lock.current) {
        setOpen(false);
        setNewCategory(false);
        setEditingExpense(null);
        setEditingCategory(null);
        setConfirmDelete(null);
        setError('');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, newCategory, confirmDelete]);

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
    const payload = {
      entryDate: new Date(String(v.get('date'))),
      expenseCategoryId: String(v.get('category')),
      account: String(v.get('account')) as 'CASH' | 'KBZPAY' | 'AYAPAY',
      amount: Number(v.get('amount')),
      subject: String(v.get('subject')),
    };
    const action = editingExpense
      ? updateExpense({ entryId: editingExpense.id, ...payload })
      : recordExpense(payload);
    startTransition(() => {
      void action
        .then((res) => {
          if (!res.ok) {
            setError(res.error);
            return;
          }
          setOpen(false);
          setEditingExpense(null);
          router.refresh();
        })
        .catch((reason: unknown) => {
          setError(
            reason instanceof Error ? reason.message : 'Unable to save expense',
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
    const action = editingCategory
      ? updateExpenseCategory({
          categoryId: editingCategory.id,
          nameEn: String(v.get('nameEn')),
          nameMm: String(v.get('nameMm')),
          isOwnerDrawing: v.get('isOwnerDrawing') === 'on',
          isActive: v.get('isActive') === 'on',
        })
      : createExpenseCategory({
          nameEn: String(v.get('nameEn')),
          nameMm: String(v.get('nameMm')),
          isOwnerDrawing: v.get('isOwnerDrawing') === 'on',
        });
    startTransition(() => {
      void action
        .then((res) => {
          if (!res.ok) {
            setError(res.error);
            return;
          }
          setNewCategory(false);
          setEditingCategory(null);
          router.refresh();
        })
        .catch((reason: unknown) => {
          setError(
            reason instanceof Error
              ? reason.message
              : 'Unable to save category',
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
        .then((res) => {
          if (!res.ok) {
            setError(res.error);
            return;
          }
          router.refresh();
        })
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

  const handleConfirmDelete = () => {
    if (!confirmDelete || lock.current) return;
    lock.current = true;
    setError('');
    const action =
      confirmDelete.kind === 'expense'
        ? deleteExpense(confirmDelete.id)
        : deleteExpenseCategory(confirmDelete.id);
    startTransition(() => {
      void action
        .then((res) => {
          if (!res.ok) {
            setError(res.error);
            return;
          }
          setConfirmDelete(null);
          router.refresh();
        })
        .catch((reason: unknown) => {
          setError(
            reason instanceof Error ? reason.message : 'Unable to delete',
          );
        })
        .finally(() => {
          lock.current = false;
        });
    });
  };

  const activeCategories = data.categories.filter((c) => c.isActive);
  const selectableCategories = editingExpense?.expenseCategoryId
    ? data.categories.filter(
        (c) => c.isActive || c.id === editingExpense.expenseCategoryId,
      )
    : activeCategories;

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
              setEditingCategory(null);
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
              setEditingExpense(null);
              setOpen(true);
            }}
            className="min-h-11 rounded-md bg-primary px-4 text-sm text-white hover:bg-primary-hover disabled:opacity-60"
          >
            {t.recordExpense}
          </button>
        </div>
      </div>

      {error && !open && !newCategory && !confirmDelete ? (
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
            <div
              key={cat.id}
              className={`inline-flex min-h-9 items-center gap-1 rounded-md border pl-2.5 pr-1 text-xs ${
                cat.isActive
                  ? 'border-hairline bg-surface-soft text-charcoal'
                  : 'border-hairline bg-canvas text-steel opacity-75'
              }`}
            >
              <button
                type="button"
                disabled={pending}
                onClick={() => handleToggleCategory(cat.id, !cat.isActive)}
                className={`inline-flex items-center gap-1.5 py-1 pr-1 text-left hover:underline ${
                  cat.isActive ? '' : 'line-through'
                }`}
                title={cat.isActive ? t.active : t.inactive}
              >
                <span>{locale === 'mm' ? cat.nameMm : cat.nameEn}</span>
                {cat.isOwnerDrawing ? (
                  <span className="rounded-sm bg-tint-cream px-1.5 py-0.5 text-[10px]">
                    {t.ownerDrawing}
                  </span>
                ) : null}
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setError('');
                  setEditingCategory(cat);
                  setNewCategory(true);
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded text-steel transition hover:bg-surface hover:text-ink"
                title={t.edit}
                aria-label={t.edit}
              >
                <Pencil size={12} />
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setError('');
                  setConfirmDelete({
                    kind: 'category',
                    id: cat.id,
                    label: locale === 'mm' ? cat.nameMm : cat.nameEn,
                    description: t.confirmDeleteCategory,
                  });
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded text-[#9b1c1c] transition hover:bg-tint-rose"
                title={t.delete}
                aria-label={t.delete}
              >
                <Trash2 size={12} />
              </button>
            </div>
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
                {formatDateOnly(row.date)} · {row.account}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <p className="font-semibold tabular-nums text-[#9b1c1c]">
                -{money(row.outAmount)}
              </p>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setEditingExpense(row);
                    setOpen(true);
                  }}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-hairline bg-canvas text-charcoal transition hover:bg-surface"
                  title={t.edit}
                  aria-label={t.edit}
                >
                  <Pencil size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setConfirmDelete({
                      kind: 'expense',
                      id: row.id,
                      label: `${row.subject} (-${money(row.outAmount)})`,
                      description: t.confirmDeleteExpense,
                    });
                  }}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-error/25 bg-canvas text-[#9b1c1c] transition hover:bg-tint-rose"
                  title={t.delete}
                  aria-label={t.delete}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          </div>
        ))}
        {expenses.length === 0 && (
          <p className="p-10 text-center text-sm text-steel">{t.noRows}</p>
        )}
      </div>

      {(open || newCategory) && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-primary/35 backdrop-blur-[1px] sm:items-center sm:p-4">
          <form
            key={
              newCategory
                ? (editingCategory?.id ?? 'new-cat')
                : (editingExpense?.id ?? 'new-exp')
            }
            action={newCategory ? saveCategory : save}
            className="max-h-[90dvh] w-full max-w-lg space-y-3 overflow-y-auto rounded-t-xl bg-canvas p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-lg sm:pb-5"
          >
            <h2 className="text-xl font-semibold">
              {newCategory
                ? editingCategory
                  ? t.editCategoryTitle
                  : t.newCategoryTitle
                : editingExpense
                  ? t.editExpenseTitle
                  : t.recordExpenseTitle}
            </h2>
            {newCategory ? (
              <>
                <input
                  name="nameEn"
                  required
                  maxLength={120}
                  defaultValue={editingCategory?.nameEn ?? ''}
                  placeholder={t.nameEn}
                  className="h-11 w-full rounded-md border border-hairline-strong px-3"
                />
                <input
                  name="nameMm"
                  required
                  maxLength={120}
                  defaultValue={editingCategory?.nameMm ?? ''}
                  placeholder={t.nameMm}
                  className="h-11 w-full rounded-md border border-hairline-strong px-3"
                />
                <label className="flex min-h-11 items-center gap-2 text-sm text-charcoal">
                  <input
                    type="checkbox"
                    name="isOwnerDrawing"
                    defaultChecked={editingCategory?.isOwnerDrawing ?? false}
                    className="h-4 w-4"
                  />
                  <span>
                    {t.ownerDrawing}
                    <small className="block text-xs text-steel">
                      {t.ownerDrawingHint}
                    </small>
                  </span>
                </label>
                {editingCategory && (
                  <label className="flex min-h-10 items-center gap-2 text-sm text-charcoal">
                    <input
                      type="checkbox"
                      name="isActive"
                      defaultChecked={editingCategory.isActive}
                      className="h-4 w-4"
                    />
                    <span>{t.active}</span>
                  </label>
                )}
              </>
            ) : (
              <>
                <input
                  name="date"
                  type="date"
                  required
                  defaultValue={
                    editingExpense
                      ? editingExpense.date.slice(0, 10)
                      : todayLocalIso()
                  }
                  className="h-11 w-full rounded-md border border-hairline-strong px-3"
                />
                <select
                  name="category"
                  required
                  defaultValue={
                    editingExpense?.expenseCategoryId ??
                    selectableCategories[0]?.id ??
                    ''
                  }
                  className="h-11 w-full rounded-md border border-hairline-strong px-3"
                >
                  {selectableCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {locale === 'mm' ? c.nameMm : c.nameEn}
                    </option>
                  ))}
                </select>
                <select
                  name="account"
                  defaultValue={editingExpense?.account ?? 'CASH'}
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
                  defaultValue={editingExpense?.outAmount ?? ''}
                  placeholder={t.amount}
                  className="h-11 w-full rounded-md border border-hairline-strong px-3 tabular-nums"
                />
                <input
                  name="subject"
                  required
                  maxLength={240}
                  defaultValue={editingExpense?.subject ?? ''}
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
                  setEditingExpense(null);
                  setEditingCategory(null);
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

      {confirmDelete && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-primary/40 sm:items-center sm:p-4">
          <div className="w-full max-w-md space-y-4 rounded-t-xl border border-hairline bg-canvas p-5 shadow-xl sm:rounded-lg">
            <h2 className="text-lg font-semibold text-primary">
              {t.confirmDeleteTitle}
            </h2>
            <div className="flex items-start gap-3 rounded-lg border border-error/25 bg-tint-rose/60 p-3.5 text-[#9b1c1c]">
              <AlertTriangle size={18} className="mt-0.5 shrink-0" />
              <div className="min-w-0 text-sm">
                <p className="font-semibold">{confirmDelete.label}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#7f1d1d]">
                  {confirmDelete.description}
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
                onClick={handleConfirmDelete}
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
