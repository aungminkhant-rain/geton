'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Lock,
  Printer,
  ReceiptText,
  WalletCards,
  X,
} from 'lucide-react';
import { closeAnnualPeriod, closeMonthlyPeriod } from '@/actions/closing.actions';
import { NumberInput } from '@/components/shared/number-input';
import { RefreshButton } from '@/components/shared/refresh-button';
import type { ClosingData, ClosingPeriodRow } from '@/lib/closing-data';
import { t, type Locale } from '@/lib/dictionary';

type Props = { data: ClosingData; locale: Locale };
type WalletAccount = 'KBZPAY' | 'AYAPAY' | 'CASH';

function formatMoney(value: string): string {
  const number = Number(value);
  if (!Number.isFinite(number)) return '0 Ks';
  return `${number.toLocaleString('en-US', { maximumFractionDigits: 2 })} Ks`;
}

function formatVariance(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toLocaleString('en-US', {
    maximumFractionDigits: 2,
  })} Ks`;
}

function formatPercent(numerator: string, denominator: string): string {
  const base = Number(denominator);
  if (!Number.isFinite(base) || base === 0) return '0.0%';
  return `${((Number(numerator) / base) * 100).toFixed(1)}%`;
}

function formatDate(iso: string | null, _locale: Locale): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(new Date(iso));
}

function periodLabel(row: ClosingPeriodRow): string {
  const date = new Date(row.start);
  if (row.type === 'ANNUAL') return String(date.getUTCFullYear());
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

function monthShortName(month: number): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'short',
  }).format(new Date(Date.UTC(2020, month - 1, 1)));
}

function StatCard({
  label,
  value,
  hint,
  navy = false,
}: {
  label: string;
  value: string;
  hint?: string;
  navy?: boolean;
}) {
  return (
    <div
      className={
        navy
          ? 'ui-hero-card p-4'
          : 'ui-card p-4 text-ink'
      }
    >
      <p className={`text-xs font-medium ${navy ? 'text-white/75' : 'text-steel'}`}>
        {label}
      </p>
      <p className="mt-2 text-xl font-semibold tabular-nums">{value}</p>
      {hint ? (
        <p className={`mt-2 text-xs ${navy ? 'text-white/75' : 'text-steel'}`}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-tint-cream px-2 py-1 text-xs font-medium text-charcoal">
      {children}
    </span>
  );
}

export default function ClosingClient({ data, locale }: Props) {
  const router = useRouter();
  const closeLock = useRef(false);
  const [mode, setMode] = useState<'monthly' | 'annual'>('monthly');
  const [year, setYear] = useState(data.year);
  const [month, setMonth] = useState(data.month);
  const [actual, setActual] = useState<Record<WalletAccount, string>>({
    KBZPAY: '',
    AYAPAY: '',
    CASH: '',
  });
  const [confirm, setConfirm] = useState<'MONTHLY' | 'ANNUAL' | null>(null);
  const [selected, setSelected] = useState<ClosingPeriodRow | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!selected) return;
    document.body.classList.add('printing-statement');
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('printing-statement');
      window.removeEventListener('keydown', onKey);
    };
  }, [selected]);

  useEffect(() => {
    setYear(data.year);
    setMonth(data.month);
    setActual({ KBZPAY: '', AYAPAY: '', CASH: '' });
    setError('');
    setSuccess('');
  }, [data.year, data.month]);

  const navigate = (nextYear: number, nextMonth: number) => {
    setYear(nextYear);
    setMonth(nextMonth);
    router.push(
      `/${locale}/owner/closing?year=${nextYear}&month=${nextMonth}`,
    );
  };

  const currentMonthRow = data.months.find((row) => row.month === month);
  const monthLocked = currentMonthRow?.status === 'LOCKED';
  const annualLocked = data.annual.locked;

  const walletRows: Array<{
    account: WalletAccount;
    label: string;
    system: string;
  }> = [
    { account: 'KBZPAY', label: t(locale, 'closing', 'kbzpay'), system: data.summary.kbz },
    { account: 'AYAPAY', label: t(locale, 'closing', 'ayapay'), system: data.summary.aya },
    { account: 'CASH', label: t(locale, 'closing', 'cash'), system: data.summary.cash },
  ];

  const walletTotal =
    Number(data.summary.kbz) + Number(data.summary.aya) + Number(data.summary.cash);

  const unlockedNames = data.unlockedMonths
    .map((value) => `${monthShortName(value)} (${String(value).padStart(2, '0')})`)
    .join(', ');

  const openConfirm = () => {
    setError('');
    setSuccess('');
    setConfirm(mode === 'annual' ? 'ANNUAL' : 'MONTHLY');
  };

  const runClose = () => {
    if (!confirm || closeLock.current) return;
    closeLock.current = true;
    const target = confirm;
    setError('');
    setSuccess('');
    startTransition(() => {
      void (async () => {
        try {
          const res =
            target === 'MONTHLY'
              ? await closeMonthlyPeriod({ year, month })
              : await closeAnnualPeriod({ year });
          setConfirm(null);
          if (!res.ok) {
            setError(res.error);
            return;
          }
          setSuccess(t(locale, 'closing', 'lockedSuccess'));
          router.refresh();
        } catch (reason) {
          setConfirm(null);
          setError(
            reason instanceof Error
              ? reason.message
              : t(locale, 'closing', 'errorFallback'),
          );
        } finally {
          closeLock.current = false;
        }
      })();
    });
  };

  const openHistoryRow = (row: ClosingPeriodRow) => {
    setSelected(row);
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-steel">{t(locale, 'closing', 'eyebrow')}</p>
          <h1 className="font-display mt-1 text-2xl font-bold leading-relaxed text-primary sm:text-3xl">
            {t(locale, 'closing', 'title')}
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-steel">
            {t(locale, 'closing', 'subtitle')} · {data.branchName}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <RefreshButton locale={locale} compact />
          <label className="text-xs font-medium text-steel">
            {t(locale, 'closing', 'year')}
            <select
              value={year}
              onChange={(event) => navigate(Number(event.target.value), month)}
              className="mt-1 block h-11 rounded-md border border-hairline-strong bg-canvas px-3 text-sm text-ink"
            >
              {Array.from({ length: 9 }, (_, index) => data.year - 4 + index).map(
                (value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ),
              )}
            </select>
          </label>
          {mode === 'monthly' ? (
            <label className="text-xs font-medium text-steel">
              {t(locale, 'closing', 'month')}
              <select
                value={month}
                onChange={(event) => navigate(year, Number(event.target.value))}
                className="mt-1 block h-11 rounded-md border border-hairline-strong bg-canvas px-3 text-sm text-ink"
              >
                {Array.from({ length: 12 }, (_, index) => index + 1).map((value) => (
                  <option key={value} value={value}>
                    {monthShortName(value)} · {String(value).padStart(2, '0')}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      </header>

      {error ? (
        <p className="rounded-md border border-hairline bg-tint-rose px-3 py-2 text-sm text-error">
          {error}
        </p>
      ) : null}
      {success ? (
        <p className="flex items-center gap-2 rounded-md border border-hairline bg-tint-mint px-3 py-2 text-sm text-[#0e6b22]">
          <CheckCircle2 size={16} />
          {success}
        </p>
      ) : null}

      <div className="flex w-fit rounded-md border border-hairline bg-canvas p-1">
        <button
          type="button"
          onClick={() => setMode('monthly')}
          className={`min-h-11 rounded-md px-4 text-sm font-medium ${
            mode === 'monthly'
              ? 'bg-primary text-white'
              : 'text-steel hover:bg-surface'
          }`}
        >
          {t(locale, 'closing', 'monthlyTab')}
        </button>
        <button
          type="button"
          onClick={() => setMode('annual')}
          className={`min-h-11 rounded-md px-4 text-sm font-medium ${
            mode === 'annual'
              ? 'bg-primary text-white'
              : 'text-steel hover:bg-surface'
          }`}
        >
          {t(locale, 'closing', 'annualTab')}
        </button>
      </div>

      {mode === 'monthly' ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label={t(locale, 'closing', 'netSales')}
              value={formatMoney(data.summary.netSales)}
              hint={`${t(locale, 'closing', 'grossSales')}: ${formatMoney(
                data.summary.grossSales,
              )} · ${t(locale, 'closing', 'refunds')}: ${formatMoney(
                data.summary.refunds,
              )}`}
            />
            <StatCard
              label={t(locale, 'closing', 'cogs')}
              value={formatMoney(data.summary.cogs)}
              hint={`${t(locale, 'closing', 'closingStock')}: ${formatMoney(
                data.summary.closingStock,
              )}`}
            />
            <StatCard
              label={t(locale, 'closing', 'grossProfit')}
              value={formatMoney(data.summary.grossProfit)}
              hint={`${t(locale, 'closing', 'grossMargin')}: ${formatPercent(
                data.summary.grossProfit,
                data.summary.netSales,
              )}`}
            />
            <StatCard
              label={t(locale, 'closing', 'netProfit')}
              value={formatMoney(data.summary.netProfit)}
              hint={`${t(locale, 'closing', 'operatingExpenses')}: ${formatMoney(
                data.summary.expenses,
              )} · ${t(locale, 'closing', 'netMargin')}: ${formatPercent(
                data.summary.netProfit,
                data.summary.netSales,
              )}`}
              navy
            />
            <StatCard
              label={t(locale, 'closing', 'openingStock')}
              value={formatMoney(data.summary.openingStock)}
            />
            <StatCard
              label={t(locale, 'closing', 'closingStock')}
              value={formatMoney(data.summary.closingStock)}
            />
            <StatCard
              label={t(locale, 'closing', 'operatingExpenses')}
              value={formatMoney(data.summary.expenses)}
            />
            <StatCard
              label={t(locale, 'closing', 'walletTotal')}
              value={formatMoney(String(walletTotal))}
              hint={`${t(locale, 'closing', 'kbzpay')} · ${t(
                locale,
                'closing',
                'ayapay',
              )} · ${t(locale, 'closing', 'cash')}`}
            />
          </div>

          <section className="rounded-lg border border-hairline bg-canvas p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 font-semibold text-ink">
                  <WalletCards size={18} />
                  {t(locale, 'closing', 'walletReconciliation')}
                </h2>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-steel">
                  {t(locale, 'closing', 'walletReconciliationHint')}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/${locale}/owner/ledger`}
                  className="inline-flex min-h-11 items-center gap-2 rounded-md border border-hairline-strong px-3 text-sm font-medium text-charcoal hover:bg-surface"
                >
                  <ReceiptText size={16} />
                  {t(locale, 'closing', 'openLedger')}
                </Link>
                <Link
                  href={`/${locale}/owner/expenses`}
                  className="inline-flex min-h-11 items-center gap-2 rounded-md border border-hairline-strong px-3 text-sm font-medium text-charcoal hover:bg-surface"
                >
                  <ArrowRight size={16} />
                  {t(locale, 'closing', 'openExpenses')}
                </Link>
              </div>
            </div>

            <div className="mt-4 overflow-hidden rounded-md border border-hairline">
              <div className="hidden grid-cols-[1.2fr_1fr_1fr_1fr] gap-3 bg-surface px-4 py-3 text-xs font-semibold text-steel md:grid">
                <span>{t(locale, 'closing', 'account')}</span>
                <span className="text-right">{t(locale, 'closing', 'systemBalance')}</span>
                <span>{t(locale, 'closing', 'actualBalance')}</span>
                <span className="text-right">{t(locale, 'closing', 'variance')}</span>
              </div>
              {walletRows.map((row) => {
                const actualValue = actual[row.account];
                const varianceValue =
                  actualValue.trim() === ''
                    ? null
                    : Number(actualValue) - Number(row.system);
                const matched =
                  varianceValue !== null && Math.abs(varianceValue) < 0.005;
                return (
                  <div
                    key={row.account}
                    className="grid gap-2 border-b border-hairline-soft p-4 last:border-b-0 md:grid-cols-[1.2fr_1fr_1fr_1fr] md:items-center md:gap-3"
                  >
                    <span className="text-sm font-medium text-ink">{row.label}</span>
                    <span className="text-right text-sm font-semibold tabular-nums text-ink">
                      {formatMoney(row.system)}
                    </span>
                    <NumberInput
                      value={actualValue}
                      onChange={(event) =>
                        setActual((current) => ({
                          ...current,
                          [row.account]: event.target.value,
                        }))
                      }
                      min="0"
                      step="0.01"
                      placeholder={t(locale, 'closing', 'actualPlaceholder')}
                      className="h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 text-sm tabular-nums text-ink"
                    />
                    <span
                      className={`text-right text-sm font-semibold tabular-nums ${
                        varianceValue === null
                          ? 'text-steel'
                          : matched
                            ? 'text-[#0e6b22]'
                            : 'text-error'
                      }`}
                    >
                      {varianceValue === null
                        ? '—'
                        : matched
                          ? t(locale, 'closing', 'balanced')
                          : formatVariance(varianceValue)}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-steel">
              {t(locale, 'closing', 'optional')}
            </p>
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-lg border border-hairline bg-canvas p-5">
              <h2 className="flex items-center gap-2 font-semibold text-ink">
                <AlertTriangle size={18} className="text-warning" />
                {t(locale, 'closing', 'operationalWarnings')}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-steel">
                {t(locale, 'closing', 'warningsHint')}
              </p>
              <div className="mt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface px-3 py-3">
                  <span className="text-sm text-charcoal">
                    {t(locale, 'closing', 'openReceivables')} ·{' '}
                    {data.summary.openReceivableCount}
                  </span>
                  <span className="text-sm font-semibold tabular-nums text-ink">
                    {formatMoney(data.summary.openReceivables)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface px-3 py-3">
                  <span className="text-sm text-charcoal">
                    {t(locale, 'closing', 'openPayables')} ·{' '}
                    {data.summary.openPayableCount}
                  </span>
                  <span className="text-sm font-semibold tabular-nums text-ink">
                    {formatMoney(data.summary.openPayables)}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-hairline bg-canvas p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 font-semibold text-ink">
                    <Lock size={18} />
                    {t(locale, 'closing', 'closeMonth')}
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-steel">
                    {monthLocked
                      ? t(locale, 'closing', 'monthlyLockedNotice')
                      : t(locale, 'closing', 'confirmMonthWarning')}
                  </p>
                </div>
                <Badge>
                  {monthLocked
                    ? t(locale, 'closing', 'locked')
                    : t(locale, 'closing', 'open')}
                </Badge>
              </div>
              <button
                type="button"
                onClick={openConfirm}
                disabled={monthLocked || pending}
                className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-hairline disabled:text-steel"
              >
                <Lock size={16} />
                {t(locale, 'closing', 'closeMonth')}
              </button>
            </div>
          </section>
        </>
      ) : (
        <>
          <section className="rounded-lg border border-hairline bg-canvas p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold text-ink">
                  {t(locale, 'closing', 'annualReadiness')}
                </h2>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-steel">
                  {t(locale, 'closing', 'readinessHint')}
                </p>
              </div>
              <div className="text-right">
                <Badge>
                  {data.lockedMonths}/12 {t(locale, 'closing', 'locked')}
                </Badge>
                {annualLocked ? (
                  <p className="mt-2 text-xs text-[#0e6b22]">
                    {t(locale, 'closing', 'annualLockedNotice')}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {data.months.map((row) => {
                const period = data.history.find((item) => item.id === row.periodId);
                const locked = row.status === 'LOCKED';
                return (
                  <button
                    key={row.month}
                    type="button"
                    disabled={!period}
                    onClick={() => {
                      if (period) openHistoryRow(period);
                    }}
                    className={`rounded-md border p-3 text-left ${
                      locked
                        ? 'border-hairline bg-tint-mint/40'
                        : 'border-hairline bg-surface'
                    } ${period ? 'hover:border-hairline-strong' : 'cursor-default'}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-ink">
                        {monthShortName(row.month)}
                      </span>
                      <span
                        className={`rounded-sm px-1.5 py-0.5 text-[11px] font-medium ${
                          locked
                            ? 'bg-tint-mint text-[#0e6b22]'
                            : 'bg-tint-peach text-[#793400]'
                        }`}
                      >
                        {locked
                          ? t(locale, 'closing', 'locked')
                          : t(locale, 'closing', 'open')}
                      </span>
                    </div>
                    <p className="mt-2 text-xs tabular-nums text-steel">
                      {row.netProfit === null ? '—' : formatMoney(row.netProfit)}
                    </p>
                  </button>
                );
              })}
            </div>

            {!annualLocked && data.unlockedMonths.length > 0 ? (
              <p className="mt-3 rounded-md bg-tint-rose px-3 py-2 text-sm text-error">
                {t(locale, 'closing', 'unlockedMonths')}: {unlockedNames}
              </p>
            ) : null}
          </section>

          <section>
            <h2 className="mb-3 font-semibold text-ink">
              {t(locale, 'closing', 'annualRollup')}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label={t(locale, 'closing', 'openingStock')}
                value={formatMoney(data.annual.openingStock)}
              />
              <StatCard
                label={t(locale, 'closing', 'closingStock')}
                value={formatMoney(data.annual.closingStock)}
              />
              <StatCard
                label={t(locale, 'closing', 'netSales')}
                value={formatMoney(data.annual.netSales)}
              />
              <StatCard
                label={t(locale, 'closing', 'cogs')}
                value={formatMoney(data.annual.cogs)}
              />
              <StatCard
                label={t(locale, 'closing', 'grossProfit')}
                value={formatMoney(data.annual.grossProfit)}
                hint={`${t(locale, 'closing', 'grossMargin')}: ${formatPercent(
                  data.annual.grossProfit,
                  data.annual.netSales,
                )}`}
              />
              <StatCard
                label={t(locale, 'closing', 'operatingExpenses')}
                value={formatMoney(data.annual.expenses)}
              />
              <StatCard
                label={t(locale, 'closing', 'netProfit')}
                value={formatMoney(data.annual.netProfit)}
                hint={`${t(locale, 'closing', 'netMargin')}: ${formatPercent(
                  data.annual.netProfit,
                  data.annual.netSales,
                )}`}
                navy
              />
              <StatCard
                label={t(locale, 'closing', 'walletTotal')}
                value={formatMoney(
                  String(
                    Number(data.annual.kbz) +
                      Number(data.annual.aya) +
                      Number(data.annual.cash),
                  ),
                )}
                hint={`${t(locale, 'closing', 'kbzpay')}: ${formatMoney(
                  data.annual.kbz,
                )} · ${t(locale, 'closing', 'ayapay')}: ${formatMoney(
                  data.annual.aya,
                )} · ${t(locale, 'closing', 'cash')}: ${formatMoney(
                  data.annual.cash,
                )}`}
              />
            </div>
          </section>

          <section className="rounded-lg border border-hairline bg-canvas p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 font-semibold text-ink">
                  <Lock size={18} />
                  {t(locale, 'closing', 'closeYear')}
                </h2>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-steel">
                  {annualLocked
                    ? t(locale, 'closing', 'annualLockedNotice')
                    : t(locale, 'closing', 'confirmYearWarning')}
                </p>
              </div>
              <Badge>
                {annualLocked
                  ? t(locale, 'closing', 'locked')
                  : t(locale, 'closing', 'open')}
              </Badge>
            </div>
            <button
              type="button"
              onClick={openConfirm}
              disabled={annualLocked || data.unlockedMonths.length > 0 || pending}
              className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-hairline disabled:text-steel"
            >
              <Lock size={16} />
              {t(locale, 'closing', 'closeYear')}
            </button>
          </section>
        </>
      )}

      <section className="rounded-lg border border-hairline bg-canvas">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline p-4">
          <div>
            <h2 className="font-semibold text-ink">
              {t(locale, 'closing', 'lockedPeriods')}
            </h2>
            <p className="mt-1 text-sm text-steel">
              {t(locale, 'closing', 'historyHint')}
            </p>
          </div>
        </div>

        {data.history.length === 0 ? (
          <p className="p-4 text-sm text-steel">
            {t(locale, 'closing', 'noHistory')}
          </p>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[860px] border-collapse text-sm">
                <thead className="bg-surface text-xs font-semibold text-steel">
                  <tr>
                    <th className="px-4 py-3 text-left">
                      {t(locale, 'closing', 'period')}
                    </th>
                    <th className="px-4 py-3 text-left">
                      {t(locale, 'closing', 'type')}
                    </th>
                    <th className="px-4 py-3 text-right">
                      {t(locale, 'closing', 'netSalesShort')}
                    </th>
                    <th className="px-4 py-3 text-right">
                      {t(locale, 'closing', 'grossProfitShort')}
                    </th>
                    <th className="px-4 py-3 text-right">
                      {t(locale, 'closing', 'expensesShort')}
                    </th>
                    <th className="px-4 py-3 text-right">
                      {t(locale, 'closing', 'netProfitShort')}
                    </th>
                    <th className="px-4 py-3 text-right">
                      {t(locale, 'closing', 'closingStockShort')}
                    </th>
                    <th className="px-4 py-3 text-right">
                      {t(locale, 'closing', 'lockedDate')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.history.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => openHistoryRow(row)}
                      className="cursor-pointer border-t border-hairline-soft hover:bg-surface-soft"
                    >
                      <td className="px-4 py-3 font-medium tabular-nums text-ink">
                        {periodLabel(row)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge>
                          {row.type === 'ANNUAL'
                            ? t(locale, 'closing', 'annualPeriod')
                            : t(locale, 'closing', 'monthlyPeriod')}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-ink">
                        {formatMoney(row.netSales)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-ink">
                        {formatMoney(row.grossProfit)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-ink">
                        {formatMoney(row.expenses)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-ink">
                        {formatMoney(row.netProfit)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-ink">
                        {formatMoney(row.closingStock)}
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-steel">
                        {formatDate(row.closedAt, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-hairline-soft md:hidden">
              {data.history.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => openHistoryRow(row)}
                  className="flex w-full flex-col gap-2 p-4 text-left hover:bg-surface-soft"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium tabular-nums text-ink">
                      {periodLabel(row)}
                    </span>
                    <Badge>
                      {row.type === 'ANNUAL'
                        ? t(locale, 'closing', 'annualPeriod')
                        : t(locale, 'closing', 'monthlyPeriod')}
                    </Badge>
                  </div>
                  <div className="flex items-end justify-between gap-3">
                    <span className="text-xs text-steel">
                      {t(locale, 'closing', 'netProfitShort')}
                    </span>
                    <span className="font-semibold tabular-nums text-ink">
                      {formatMoney(row.netProfit)}
                    </span>
                  </div>
                  <div className="flex items-end justify-between gap-3 text-xs text-steel">
                    <span>{t(locale, 'closing', 'lockedDate')}</span>
                    <span>{formatDate(row.closedAt, locale)}</span>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
      </section>

      {confirm ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-primary/40 sm:items-center sm:p-4">
          <div className="w-full max-w-lg rounded-t-xl border border-hairline bg-canvas p-5 sm:rounded-lg">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-ink">
                  {t(locale, 'closing', 'confirmTitle')}
                </h2>
                <p className="mt-1 text-sm text-steel">
                  {confirm === 'ANNUAL'
                    ? t(locale, 'closing', 'confirmYearWarning')
                    : t(locale, 'closing', 'confirmMonthWarning')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirm(null)}
                className="rounded-md p-2 text-steel hover:bg-surface"
                aria-label={t(locale, 'closing', 'close')}
              >
                <X size={18} />
              </button>
            </div>
            <div className="mt-4 rounded-md bg-surface px-3 py-3 text-sm text-charcoal">
              {confirm === 'ANNUAL'
                ? `${year} · ${t(locale, 'closing', 'annualPeriod')}`
                : `${year}-${String(month).padStart(2, '0')} · ${t(
                    locale,
                    'closing',
                    'monthlyPeriod',
                  )}`}
            </div>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirm(null)}
                className="min-h-11 flex-1 rounded-md border border-hairline-strong bg-canvas text-sm font-medium text-charcoal hover:bg-surface"
              >
                {t(locale, 'closing', 'cancel')}
              </button>
              <button
                type="button"
                onClick={runClose}
                disabled={pending}
                className="min-h-11 flex-1 rounded-md bg-primary text-sm font-medium text-white disabled:bg-hairline disabled:text-steel"
              >
                {pending
                  ? t(locale, 'closing', 'loading')
                  : t(locale, 'closing', 'confirmAction')}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {selected && typeof document !== 'undefined'
        ? createPortal(
            <div className="closing-print-layer fixed inset-0 z-50 flex items-end justify-center bg-primary/40 sm:items-center sm:p-4">
              <style>{`@media print { @page { size: A4 portrait; margin: 12mm; } body { width: auto !important; } }`}</style>
              <div className="closing-statement max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-xl border border-hairline bg-canvas p-5 sm:rounded-lg">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <img
                      src="/logo.png"
                      alt="Get On Fashion"
                      width={48}
                      height={48}
                      className="h-12 w-12 shrink-0 rounded-full border border-[#d4a446]/60 bg-black object-cover"
                    />
                    <div>
                      <p className="text-sm text-steel">
                        {t(locale, 'closing', 'statementHint')}
                      </p>
                      <h2 className="mt-1 text-xl font-semibold text-ink">
                        {t(locale, 'closing', 'statement')}
                      </h2>
                      <p className="mt-1 text-sm text-steel">
                        {data.branchName} · {periodLabel(selected)}
                      </p>
                      {data.branchAddress || data.branchPhone ? (
                        <p className="mt-1 text-xs text-steel">
                          {data.branchAddress}
                          {data.branchAddress && data.branchPhone ? ' · ' : ''}
                          {data.branchPhone}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <div className="print-hide flex gap-2">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex min-h-11 items-center gap-2 rounded-md border border-hairline-strong px-3 text-sm font-medium text-charcoal hover:bg-surface"
                    >
                      <Printer size={16} />
                      {t(locale, 'closing', 'print')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelected(null)}
                      className="rounded-md p-2 text-steel hover:bg-surface"
                      aria-label={t(locale, 'closing', 'close')}
                    >
                      <X size={18} />
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-y border-hairline py-3">
                  <Badge>
                    {selected.type === 'ANNUAL'
                      ? t(locale, 'closing', 'annualPeriod')
                      : t(locale, 'closing', 'monthlyPeriod')}
                  </Badge>
                  <span className="text-xs text-steel">
                    {t(locale, 'closing', 'lockedDate')}:{' '}
                    {formatDate(selected.closedAt, locale)}
                  </span>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-md border border-hairline p-4">
                    <h3 className="text-sm font-semibold text-ink">
                      {t(locale, 'closing', 'stockSection')}
                    </h3>
                    <dl className="mt-3 space-y-2 text-sm">
                      <div className="flex justify-between gap-3">
                        <dt className="text-steel">
                          {t(locale, 'closing', 'openingStock')}
                        </dt>
                        <dd className="tabular-nums text-ink">
                          {formatMoney(selected.openingStock)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-steel">
                          {t(locale, 'closing', 'closingStock')}
                        </dt>
                        <dd className="tabular-nums text-ink">
                          {formatMoney(selected.closingStock)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="rounded-md border border-hairline p-4">
                    <h3 className="text-sm font-semibold text-ink">
                      {t(locale, 'closing', 'profitSection')}
                    </h3>
                    <dl className="mt-3 space-y-2 text-sm">
                      <div className="flex justify-between gap-3">
                        <dt className="text-steel">
                          {t(locale, 'closing', 'netSales')}
                        </dt>
                        <dd className="tabular-nums text-ink">
                          {formatMoney(selected.netSales)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-steel">{t(locale, 'closing', 'cogs')}</dt>
                        <dd className="tabular-nums text-ink">
                          {formatMoney(selected.cogs)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-steel">
                          {t(locale, 'closing', 'grossProfit')}
                        </dt>
                        <dd className="tabular-nums text-ink">
                          {formatMoney(selected.grossProfit)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-steel">
                          {t(locale, 'closing', 'operatingExpenses')}
                        </dt>
                        <dd className="tabular-nums text-ink">
                          {formatMoney(selected.expenses)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3 border-t border-hairline pt-2 font-semibold">
                        <dt>{t(locale, 'closing', 'netProfit')}</dt>
                        <dd className="tabular-nums">
                          {formatMoney(selected.netProfit)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="rounded-md border border-hairline p-4 sm:col-span-2">
                    <h3 className="text-sm font-semibold text-ink">
                      {t(locale, 'closing', 'endingBalances')}
                    </h3>
                    <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                      <div className="flex justify-between gap-3">
                        <dt className="text-steel">
                          {t(locale, 'closing', 'kbzpay')}
                        </dt>
                        <dd className="tabular-nums text-ink">
                          {formatMoney(selected.kbz)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-steel">
                          {t(locale, 'closing', 'ayapay')}
                        </dt>
                        <dd className="tabular-nums text-ink">
                          {formatMoney(selected.aya)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-steel">{t(locale, 'closing', 'cash')}</dt>
                        <dd className="tabular-nums text-ink">
                          {formatMoney(selected.cash)}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3 border-t border-hairline pt-2 font-semibold sm:border-t-0 sm:pt-0">
                        <dt>{t(locale, 'closing', 'walletTotal')}</dt>
                        <dd className="tabular-nums">
                          {formatMoney(
                            String(
                              Number(selected.kbz) +
                                Number(selected.aya) +
                                Number(selected.cash),
                            ),
                          )}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>

                <p className="mt-5 text-xs text-steel">
                  {t(locale, 'closing', 'generatedAt')}:{' '}
                  {new Date().toLocaleString(locale === 'mm' ? 'en-GB' : 'en-US')}
                </p>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
