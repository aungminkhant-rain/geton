'use client';

import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  Lock,
  ReceiptText,
  WalletCards,
} from 'lucide-react';
import { RefreshButton } from '@/components/shared/refresh-button';
import type { DashboardData, DashboardPeriod } from '@/lib/dashboard-data';
import { t, type Locale } from '@/lib/dictionary';

type Props = { data: DashboardData; locale: Locale };

const PERIODS: DashboardPeriod[] = ['today', 'week', 'month', 'year'];

const PERIOD_LABEL: Record<DashboardPeriod, string> = {
  today: 'today',
  week: 'week',
  month: 'month',
  year: 'year',
};

const MIX_COLOR: Record<'CASH' | 'KBZPAY' | 'AYAPAY', string> = {
  CASH: 'bg-[#c89b3c]',
  KBZPAY: 'bg-[#1d63b8]',
  AYAPAY: 'bg-[#6d4ac7]',
};

const MIX_DOT: Record<'CASH' | 'KBZPAY' | 'AYAPAY', string> = {
  CASH: 'bg-[#c89b3c]',
  KBZPAY: 'bg-[#1d63b8]',
  AYAPAY: 'bg-[#6d4ac7]',
};

function formatMoney(value: string): string {
  const number = Number(value);
  if (!Number.isFinite(number)) return '0 Ks';
  return `${number.toLocaleString('en-US', { maximumFractionDigits: 2 })} Ks`;
}

function formatPercent(numerator: string, denominator: string): string {
  const base = Number(denominator);
  if (!Number.isFinite(base) || base === 0) return '0.0%';
  return `${((Number(numerator) / base) * 100).toFixed(1)}%`;
}

function formatDate(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleDateString(locale === 'mm' ? 'en-GB' : 'en-US', {
    month: 'short',
    day: '2-digit',
  });
}

function formatDateTime(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleString(locale === 'mm' ? 'en-GB' : 'en-US', {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function DashboardClient({ data, locale }: Props) {
  const kpi = data.kpi;
  const maxTrend = Math.max(...data.trend.map((item) => Number(item.value)), 1);
  const mixTotal = data.mix.reduce((total, item) => total + Number(item.amount), 0);

  const paymentLabel = (status: string): string => {
    if (status === 'PAID') return t(locale, 'ownerDashboard', 'paid');
    if (status === 'PARTIAL') return t(locale, 'ownerDashboard', 'partial');
    if (status === 'UNPAID') return t(locale, 'ownerDashboard', 'unpaid');
    if (status === 'REFUNDED') return t(locale, 'ownerDashboard', 'refunded');
    return status;
  };

  const channelLabel = (channel: string): string =>
    channel === 'ONLINE'
      ? t(locale, 'ownerDashboard', 'online')
      : t(locale, 'ownerDashboard', 'walkIn');

  const statusClass = (status: string): string => {
    if (status === 'PAID') return 'badge-safe';
    if (status === 'PARTIAL') return 'badge-warn';
    if (status === 'UNPAID' || status === 'REFUNDED') return 'badge-danger';
    return 'bg-tint-gray text-charcoal';
  };

  const profitIsNegative = Number(kpi.netProfit) < 0;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-steel">
            {t(locale, 'ownerDashboard', 'eyebrow')}
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold leading-relaxed text-primary sm:text-3xl">
            {t(locale, 'ownerDashboard', 'title')}
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-steel">
            {t(locale, 'ownerDashboard', 'subtitle')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <RefreshButton locale={locale} compact />
          <div className="flex w-fit overflow-x-auto rounded-md border border-hairline bg-canvas p-1">
            {PERIODS.map((period) => {
              const active = data.periodKey === period;
              return (
                <Link
                  key={period}
                  href={`/${locale}/owner/dashboard?period=${period}`}
                  className={`min-h-10 whitespace-nowrap rounded-md px-3 text-sm font-medium ${
                    active
                      ? 'bg-primary text-white'
                      : 'text-steel hover:bg-surface'
                  }`}
                >
                  {t(locale, 'ownerDashboard', PERIOD_LABEL[period])}
                </Link>
              );
            })}
          </div>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div
          className={`p-5 text-white ${
            profitIsNegative
              ? 'rounded-lg bg-gradient-to-br from-[#8c1d1d] to-[#b52626] shadow-[0_6px_18px_rgba(181,38,38,0.20)]'
              : 'ui-hero-card'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm text-white/75">
              {t(locale, 'ownerDashboard', 'netProfit')}
            </p>
            <span
              className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                profitIsNegative
                  ? 'bg-white/20 text-white'
                  : 'bg-[#1aae39]/25 text-[#b9f6ca]'
              }`}
            >
              {formatPercent(kpi.netProfit, kpi.netSales)}
            </span>
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums">
            {formatMoney(kpi.netProfit)}
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/15 pt-3 text-xs text-white/75">
            <div>
              <p>{t(locale, 'ownerDashboard', 'grossProfit')}</p>
              <p className="mt-1 font-semibold tabular-nums text-white">
                {formatMoney(kpi.grossProfit)}
              </p>
            </div>
            <div>
              <p>{t(locale, 'ownerDashboard', 'operatingExpenses')}</p>
              <p className="mt-1 font-semibold tabular-nums text-white">
                {formatMoney(kpi.expenses)}
              </p>
            </div>
            <div>
              <p>{t(locale, 'ownerDashboard', 'netMargin')}</p>
              <p className="mt-1 font-semibold tabular-nums text-white">
                {formatPercent(kpi.netProfit, kpi.netSales)}
              </p>
            </div>
          </div>
        </div>

        <div className="ui-card p-5">
          <p className="text-sm font-medium text-steel">
            {t(locale, 'ownerDashboard', 'salesRevenue')}
          </p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-ink">
            {formatMoney(kpi.netSales)}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-steel">
            <span className="rounded-md bg-surface px-2 py-1 tabular-nums">
              {kpi.invoices} {t(locale, 'ownerDashboard', 'invoices')}
            </span>
            <span className="badge-safe rounded-md px-2 py-1 tabular-nums">
              {kpi.walkIn} {t(locale, 'ownerDashboard', 'walkIn')}
            </span>
            <span className="rounded-md border border-info/25 bg-tint-sky px-2 py-1 tabular-nums text-[#004b8d]">
              {kpi.online} {t(locale, 'ownerDashboard', 'online')}
            </span>
          </div>
        </div>

        <div className="ui-card p-5">
          <p className="flex items-center gap-2 text-sm font-medium text-steel">
            <WalletCards size={16} className="text-primary" />
            {t(locale, 'ownerDashboard', 'walletCash')}
          </p>
          <p
            className={`mt-2 text-2xl font-semibold tabular-nums ${
              Number(kpi.walletTotal) < 0 ? 'text-[#9b1c1c]' : 'text-ink'
            }`}
          >
            {formatMoney(kpi.walletTotal)}
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-hairline-soft pt-3 text-xs text-steel">
            <div>
              <p>{t(locale, 'ownerDashboard', 'kbzpay')}</p>
              <p className="mt-1 font-medium tabular-nums text-ink">
                {formatMoney(kpi.kbz)}
              </p>
            </div>
            <div>
              <p>{t(locale, 'ownerDashboard', 'ayapay')}</p>
              <p className="mt-1 font-medium tabular-nums text-ink">
                {formatMoney(kpi.aya)}
              </p>
            </div>
            <div>
              <p>{t(locale, 'ownerDashboard', 'cash')}</p>
              <p className="mt-1 font-medium tabular-nums text-ink">
                {formatMoney(kpi.cash)}
              </p>
            </div>
          </div>
        </div>

        <div className="ui-card p-5">
          <p className="flex items-center gap-2 text-sm font-medium text-steel">
            <Boxes size={16} className="text-primary" />
            {t(locale, 'ownerDashboard', 'stockValuation')}
          </p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-ink">
            {formatMoney(kpi.stockValue)}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
            <span className="badge-safe rounded-md px-2 py-1 tabular-nums">
              {kpi.stockPcs} {t(locale, 'ownerDashboard', 'pieces')}
            </span>
            <span className="badge-warn rounded-md px-2 py-1 tabular-nums">
              {kpi.lowAlerts} {t(locale, 'ownerDashboard', 'lowCount')}
            </span>
            <span className="badge-danger rounded-md px-2 py-1 tabular-nums">
              {kpi.outAlerts} {t(locale, 'ownerDashboard', 'outCount')}
            </span>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <section className="ui-card p-5">
          <div>
            <h2 className="font-semibold text-ink">
              {t(locale, 'ownerDashboard', 'salesTrend')}
            </h2>
            <p className="mt-1 text-sm text-steel">
              {t(locale, 'ownerDashboard', 'salesTrendHint')}
            </p>
          </div>
          {data.trend.length === 0 ? (
            <p className="mt-6 text-sm text-steel">
              {t(locale, 'ownerDashboard', 'noSales')}
            </p>
          ) : (
            <div className="mt-5 flex h-44 items-end gap-1 border-b border-hairline pb-2">
              {data.trend.map((item, index) => {
                const value = Number(item.value);
                const height = Math.max(3, (value / maxTrend) * 100);
                return (
                  <div
                    key={`${item.label}-${index}`}
                    className="group flex min-w-0 flex-1 flex-col items-center justify-end gap-1"
                    title={`${item.label}: ${formatMoney(item.value)}`}
                  >
                    <div
                      className={`w-full rounded-t-md transition-all duration-200 ${
                        value > 0
                          ? 'bg-gradient-to-t from-[#0a1530] to-[#244380] group-hover:from-[#b5872a] group-hover:to-[#e5c16b]'
                          : 'bg-hairline'
                      }`}
                      style={{ height: `${height}%` }}
                    />
                    <span className="text-[10px] tabular-nums text-steel">
                      {data.trend.length <= 12 ||
                      index === 0 ||
                      index === data.trend.length - 1 ||
                      index % 5 === 0
                        ? item.label
                        : ''}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="ui-card p-5">
          <h2 className="font-semibold text-ink">
            {t(locale, 'ownerDashboard', 'paymentMix')}
          </h2>
          <p className="mt-1 text-sm text-steel">
            {t(locale, 'ownerDashboard', 'paymentMixHint')}
          </p>
          <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-surface">
            {data.mix.map((item) => {
              const share = mixTotal > 0 ? (Number(item.amount) / mixTotal) * 100 : 0;
              if (share <= 0) return null;
              return (
                <div
                  key={item.account}
                  className={`${MIX_COLOR[item.account]} h-3`}
                  style={{ width: `${share}%` }}
                  title={`${item.account}: ${formatMoney(item.amount)}`}
                />
              );
            })}
          </div>
          <div className="mt-5 space-y-3">
            {data.mix.map((item) => {
              const share = mixTotal > 0 ? (Number(item.amount) / mixTotal) * 100 : 0;
              return (
                <div
                  key={item.account}
                  className="flex flex-wrap items-center justify-between gap-2 text-sm"
                >
                  <span className="flex items-center gap-2 text-charcoal">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${MIX_DOT[item.account]}`}
                    />
                    {t(locale, 'ownerDashboard', item.account.toLowerCase())}
                  </span>
                  <span className="flex items-center gap-3 text-steel">
                    <span className="tabular-nums text-ink">
                      {formatMoney(item.amount)}
                    </span>
                    <span className="w-12 text-right tabular-nums">
                      {share.toFixed(1)}%
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-4 border-t border-hairline-soft pt-3 text-xs text-steel">
            {t(locale, 'ownerDashboard', 'inflow')}: {formatMoney(String(mixTotal))}
          </p>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="ui-card p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-semibold text-ink">
                <AlertTriangle size={18} className="text-warning" />
                {t(locale, 'ownerDashboard', 'receivablesPayables')}
              </h2>
              <p className="mt-1 text-sm text-steel">
                {t(locale, 'ownerDashboard', 'attention')}
              </p>
            </div>
          </div>
          <div className="mt-4 space-y-2">
            <Link
              href={`/${locale}/orders`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface px-3 py-3 hover:bg-surface-hover"
            >
              <span>
                <span className="block text-sm text-charcoal">
                  {t(locale, 'ownerDashboard', 'openOrders')} ·{' '}
                  {data.attention.orders}
                </span>
                <span className="mt-1 block text-xs text-steel">
                  {t(locale, 'ownerDashboard', 'customerDue')}
                </span>
              </span>
              <span className="flex items-center gap-2 text-sm font-semibold tabular-nums text-ink">
                {formatMoney(data.attention.receivables)}
                <ArrowRight size={15} className="text-steel" />
              </span>
            </Link>

            <Link
              href={`/${locale}/owner/suppliers`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface px-3 py-3 hover:bg-surface-hover"
            >
              <span>
                <span className="block text-sm text-charcoal">
                  {t(locale, 'ownerDashboard', 'supplierPayables')} ·{' '}
                  {data.attention.payables}
                </span>
                <span className="mt-1 block text-xs text-steel">
                  {t(locale, 'ownerDashboard', 'payableDue')}
                </span>
              </span>
              <span className="flex items-center gap-2 text-sm font-semibold tabular-nums text-ink">
                {formatMoney(data.attention.payableDue)}
                <ArrowRight size={15} className="text-steel" />
              </span>
            </Link>

            <Link
              href={`/${locale}/owner/closing`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface px-3 py-3 hover:bg-surface-hover"
            >
              <span className="flex items-center gap-2 text-sm text-charcoal">
                <Lock size={15} />
                {t(locale, 'ownerDashboard', 'monthlyClosing')}
              </span>
              <span className="flex items-center gap-2">
                <span
                  className={`rounded-md px-2 py-1 text-xs font-medium ${
                    data.attention.closingLocked
                      ? 'bg-tint-mint text-[#0e6b22]'
                      : 'bg-tint-peach text-[#793400]'
                  }`}
                >
                  {data.attention.closingLocked
                    ? t(locale, 'ownerDashboard', 'locked')
                    : t(locale, 'ownerDashboard', 'open')}
                </span>
                <ArrowRight size={15} className="text-steel" />
              </span>
            </Link>
          </div>
        </section>

        <section className="ui-card p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-semibold text-ink">
                <Boxes size={18} />
                {t(locale, 'ownerDashboard', 'lowStock')}
              </h2>
              <p className="mt-1 text-sm text-steel">
                {t(locale, 'ownerDashboard', 'lowStockHint')}
              </p>
            </div>
            <Link
              href={`/${locale}/stock`}
              className="inline-flex min-h-10 items-center gap-1 text-sm font-medium text-[#0075de] hover:underline"
            >
              {t(locale, 'ownerDashboard', 'viewStock')}
              <ArrowRight size={14} />
            </Link>
          </div>
          {data.lowStock.length === 0 ? (
            <p className="mt-5 text-sm text-steel">
              {t(locale, 'ownerDashboard', 'noLowStock')}
            </p>
          ) : (
            <div className="mt-3 divide-y divide-hairline-soft">
              {data.lowStock.map((row) => (
                <div
                  key={row.itemCode}
                  className="flex flex-wrap items-center justify-between gap-2 py-3"
                >
                  <div className="min-w-0">
                    <span className="rounded-sm bg-tint-gray px-2 py-0.5 font-mono text-xs text-charcoal">
                      {row.itemCode}
                    </span>
                    <p className="mt-1 truncate text-sm text-ink">
                      {row.nameEn}
                      <span className="mm ml-2 text-xs text-steel">{row.nameMm}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-steel">{row.colorSize}</p>
                  </div>
                  <span
                    className={`rounded-md px-2 py-1 text-xs font-medium tabular-nums ${
                      row.pcs <= 0
                        ? 'bg-tint-rose text-[#9b1c1c]'
                        : 'bg-tint-peach text-[#793400]'
                    }`}
                  >
                    {row.pcs} {t(locale, 'ownerDashboard', 'pcsLeft')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section>
        <h2 className="mb-3 font-semibold text-ink">
          {t(locale, 'ownerDashboard', 'recentActivity')}
        </h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="ui-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-semibold text-ink">
                <ReceiptText size={17} />
                {t(locale, 'ownerDashboard', 'recentSales')}
              </h3>
              <Link
                href={`/${locale}/orders`}
                className="inline-flex min-h-10 items-center gap-1 text-sm font-medium text-[#0075de] hover:underline"
              >
                {t(locale, 'ownerDashboard', 'viewOrders')}
                <ArrowRight size={14} />
              </Link>
            </div>
            {data.recentSales.length === 0 ? (
              <p className="mt-5 text-sm text-steel">
                {t(locale, 'ownerDashboard', 'noActivity')}
              </p>
            ) : (
              <div className="mt-3 divide-y divide-hairline-soft">
                {data.recentSales.map((row) => (
                  <div
                    key={row.invoice}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-xs text-charcoal">
                        {row.invoice}
                      </span>
                      <p className="mt-1 text-xs text-steel">
                        {formatDate(row.date, locale)} · {channelLabel(row.channel)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`rounded-md px-2 py-1 text-xs font-medium ${statusClass(
                          row.status,
                        )}`}
                      >
                        {paymentLabel(row.status)}
                      </span>
                      <div className="text-right">
                        <p className="font-semibold tabular-nums text-ink">
                          {formatMoney(row.total)}
                        </p>
                        <p
                          className={`mt-0.5 text-xs tabular-nums ${
                            Number(row.profit) < 0 ? 'text-error' : 'text-[#0e6b22]'
                          }`}
                        >
                          {t(locale, 'ownerDashboard', 'profit')}:{' '}
                          {formatMoney(row.profit)}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="ui-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-semibold text-ink">
                <WalletCards size={17} />
                {t(locale, 'ownerDashboard', 'systemActivity')}
              </h3>
              <Link
                href={`/${locale}/owner/logs`}
                className="inline-flex min-h-10 items-center gap-1 text-sm font-medium text-[#0075de] hover:underline"
              >
                {t(locale, 'ownerDashboard', 'viewLogs')}
                <ArrowRight size={14} />
              </Link>
            </div>
            {data.audit.length === 0 ? (
              <p className="mt-5 text-sm text-steel">
                {t(locale, 'ownerDashboard', 'noActivity')}
              </p>
            ) : (
              <div className="mt-3 divide-y divide-hairline-soft">
                {data.audit.map((row) => (
                  <div key={row.id} className="py-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-sm bg-tint-gray px-2 py-0.5 font-mono text-[11px] text-charcoal">
                        {row.action.replaceAll('_', ' ')}
                      </span>
                      <span className="text-xs text-steel">
                        {formatDateTime(row.date, locale)}
                      </span>
                    </div>
                    <p className="mt-1 text-charcoal">{row.summary}</p>
                    <p className="mt-0.5 text-xs text-steel">
                      {t(locale, 'ownerDashboard', 'actor')}: {row.actor}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
