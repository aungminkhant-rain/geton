'use client';

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { Download, Printer, X } from 'lucide-react';
import { RefreshButton } from '@/components/shared/refresh-button';
import type {
  CategoryDemand,
  ReportChannel,
  ReportMode,
  ReportsData,
} from '@/lib/reports-data';
import { t, type Locale } from '@/lib/dictionary';

type Props = { data: ReportsData; locale: Locale };
type Tab = 'annual' | 'products' | 'demand' | 'slow';
type ProductSort = 'volume' | 'revenue' | 'profit';

const CHANNELS: ReportChannel[] = ['ALL', 'WALK_IN', 'ONLINE'];

function formatMoney(value: string): string {
  const number = Number(value);
  if (!Number.isFinite(number)) return '0 Ks';
  return `${number.toLocaleString('en-US', { maximumFractionDigits: 2 })} Ks`;
}

function formatDate(iso: string, _locale: Locale): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(new Date(iso));
}

function toInputDate(iso: string): string {
  return iso.slice(0, 10);
}

function sanitizeCsvCell(cell: string): string {
  const value = String(cell);
  const safe = /^[=+@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, rows: string[][]): void {
  const content = rows
    .map((row) => row.map(sanitizeCsvCell).join(','))
    .join('\r\n');
  const blob = new Blob(['\uFEFF' + content], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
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

function LockedBadge({ locked, label }: { locked: boolean; label: string }) {
  return (
    <span
      className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${
        locked ? 'badge-safe' : 'badge-warn'
      }`}
    >
      {label}
    </span>
  );
}

export default function ReportsClient({ data, locale }: Props) {
  const router = useRouter();
  const label = (key: string) => t(locale, 'reports', key);
  const [tab, setTab] = useState<Tab>('annual');
  const [productSort, setProductSort] = useState<ProductSort>('volume');
  const [threshold, setThreshold] = useState<30 | 60 | 90>(60);
  const [demandCategory, setDemandCategory] = useState(
    data.demand[0]?.code ?? '',
  );
  const [printOpen, setPrintOpen] = useState(false);
  const [customStart, setCustomStart] = useState(
    toInputDate(data.range.start),
  );
  const [customEnd, setCustomEnd] = useState(toInputDate(data.range.end));

  const currentYear = new Date().getUTCFullYear();
  const yearOptions = useMemo(() => {
    const values = new Set<number>(
      Array.from({ length: 9 }, (_, index) => currentYear - 6 + index),
    );
    values.add(data.year);
    return Array.from(values).sort((left, right) => left - right);
  }, [currentYear, data.year]);

  const go = (
    overrides: Partial<{
      year: number;
      mode: ReportMode;
      start: string;
      end: string;
      category: string;
      channel: ReportChannel;
    }>,
  ) => {
    const year = overrides.year ?? data.year;
    const mode = overrides.mode ?? data.mode;
    const start = overrides.start ?? toInputDate(data.range.start);
    const end = overrides.end ?? toInputDate(data.range.end);
    const category = overrides.category ?? data.filters.category;
    const channel = overrides.channel ?? data.filters.channel;
    const params = new URLSearchParams({
      year: String(year),
      mode,
      category,
      channel,
    });
    if (mode === 'custom') {
      params.set('start', start);
      params.set('end', end);
    }
    router.push(`/${locale}/owner/reports?${params.toString()}`);
  };

  useEffect(() => {
    setCustomStart(toInputDate(data.range.start));
    setCustomEnd(toInputDate(data.range.end));
  }, [data.range.start, data.range.end]);

  useEffect(() => {
    if (!printOpen) return;
    document.body.classList.add('printing-report');
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPrintOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('printing-report');
      window.removeEventListener('keydown', onKey);
    };
  }, [printOpen]);

  const thisYear = data.mode === 'year' && data.year === currentYear;
  const lastYear = data.mode === 'year' && data.year === currentYear - 1;
  const thisMonth = data.mode === 'month';
  const custom = data.mode === 'custom';

  const sortedProducts = useMemo(() => {
    const rows = [...data.products];
    if (productSort === 'revenue') {
      rows.sort(
        (left, right) => Number(right.netRevenue) - Number(left.netRevenue),
      );
    } else if (productSort === 'profit') {
      rows.sort(
        (left, right) => Number(right.grossProfit) - Number(left.grossProfit),
      );
    } else {
      rows.sort((left, right) => right.pcs - left.pcs);
    }
    return rows;
  }, [data.products, productSort]);

  const selectedDemand: CategoryDemand | null =
    data.demand.find((row) => row.code === demandCategory) ??
    data.demand[0] ??
    null;

  const sizeTotal =
    selectedDemand?.sizes.reduce(
      (sum, row) => sum + Math.max(0, row.pcs),
      0,
    ) ?? 0;
  const colorTotal =
    selectedDemand?.colors.reduce(
      (sum, row) => sum + Math.max(0, row.pcs),
      0,
    ) ?? 0;

  const slowRows = useMemo(
    () =>
      data.slowStock.filter(
        (row) =>
          row.lastSold === null || (row.daysIdle ?? 0) >= threshold,
      ),
    [data.slowStock, threshold],
  );
  const tiedCapital = slowRows.reduce(
    (sum, row) => sum + Number(row.stockValue),
    0,
  );

  const chartMax = Math.max(
    1,
    ...data.trend.flatMap((row) => [
      Math.abs(Number(row.netSales)),
      Math.abs(Number(row.netProfit)),
    ]),
  );

  const channelLabel = (channel: 'WALK_IN' | 'ONLINE'): string =>
    channel === 'WALK_IN' ? label('walkIn') : label('online');

  const transactionLabel = (account: 'CASH' | 'KBZPAY' | 'AYAPAY'): string => {
    if (account === 'KBZPAY') return label('kbzpay');
    if (account === 'AYAPAY') return label('ayapay');
    return label('cash');
  };

  const exportCsv = () => {
    if (tab === 'annual') {
      const rows: string[][] = [
        [
          label('month'),
          label('invoices'),
          label('csvPcs'),
          label('csvGrossSales'),
          label('csvRefunds'),
          label('csvNetSales'),
          label('csvCogs'),
          label('csvGrossProfit'),
          label('csvExpenses'),
          label('csvNetProfit'),
          label('csvMargin'),
          label('csvClosingStatus'),
        ],
        ...data.months.map((month) => [
          `${month.label} ${data.year}`,
          String(month.invoices),
          String(month.pcs),
          month.grossSales,
          month.refunds,
          month.netSales,
          month.cogs,
          month.grossProfit,
          month.expenses,
          month.netProfit,
          month.margin,
          month.locked ? label('locked') : label('open'),
        ]),
        [
          label('annualTotal'),
          String(data.annual.invoices),
          String(data.annual.pcs),
          data.annual.grossSales,
          data.annual.refunds,
          data.annual.netSales,
          data.annual.cogs,
          data.annual.grossProfit,
          data.annual.expenses,
          data.annual.netProfit,
          data.annual.grossMargin,
          '',
        ],
      ];
      downloadCsv(`get-on-fashion-annual-${data.year}.csv`, rows);
      return;
    }

    if (tab === 'products') {
      const rows: string[][] = [
        [
          label('csvProductEn'),
          label('csvProductMm'),
          label('csvCategory'),
          label('csvPcsSold'),
          label('csvNetRevenue'),
          label('csvCogs'),
          label('csvGrossProfit'),
          label('csvMargin'),
        ],
        ...sortedProducts.map((product) => [
          product.nameEn,
          product.nameMm,
          locale === 'mm' ? product.categoryNameMm : product.categoryNameEn,
          String(product.pcs),
          product.netRevenue,
          product.cogs,
          product.grossProfit,
          product.margin,
        ]),
      ];
      downloadCsv(`get-on-fashion-products-${data.year}.csv`, rows);
      return;
    }

    if (tab === 'demand' && selectedDemand) {
      const rows: string[][] = [
        [
          label('csvType'),
          label('csvNameEn'),
          label('csvNameMm'),
          label('csvPcs'),
          label('csvShare'),
          label('csvNetRevenue'),
        ],
        ...selectedDemand.sizes.map((size) => [
          label('size'),
          size.size,
          size.size,
          String(size.pcs),
          sizeTotal > 0
            ? ((Math.max(0, size.pcs) / sizeTotal) * 100).toFixed(1)
            : '0.0',
          '',
        ]),
        ...selectedDemand.colors.map((color) => [
          label('color'),
          color.nameEn,
          color.nameMm,
          String(color.pcs),
          colorTotal > 0
            ? ((Math.max(0, color.pcs) / colorTotal) * 100).toFixed(1)
            : '0.0',
          color.netRevenue,
        ]),
      ];
      downloadCsv(
        `get-on-fashion-demand-${selectedDemand.code}-${data.year}.csv`,
        rows,
      );
      return;
    }

    if (tab === 'slow') {
      const rows: string[][] = [
        [
          label('csvItemCode'),
          label('csvProductEn'),
          label('csvProductMm'),
          label('csvCategory'),
          label('csvColorSize'),
          label('csvRemaining'),
          label('csvStockValue'),
          label('csvLastSold'),
          label('csvDaysIdle'),
        ],
        ...slowRows.map((row) => [
          row.itemCode,
          row.nameEn,
          row.nameMm,
          locale === 'mm' ? row.categoryNameMm : row.categoryNameEn,
          `${row.colorCode} / ${row.size}`,
          String(row.pcs),
          row.stockValue,
          row.lastSold ? formatDate(row.lastSold, locale) : label('neverSold'),
          row.daysIdle === null ? '' : String(row.daysIdle),
        ]),
      ];
      downloadCsv(`get-on-fashion-slow-stock-${threshold}d-${data.year}.csv`, rows);
    }
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-steel">{label('eyebrow')}</p>
          <h1 className="font-display mt-1 text-2xl font-bold leading-relaxed text-primary sm:text-3xl">
            {label('title')}
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-steel">
            {label('subtitle')} · {data.branch.name}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <RefreshButton locale={locale} compact />
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex min-h-11 items-center gap-2 rounded-md border border-hairline-strong bg-canvas px-4 text-sm font-medium text-charcoal hover:bg-surface"
          >
            <Download size={16} />
            {label('exportCsv')}
          </button>
          <button
            type="button"
            onClick={() => setPrintOpen(true)}
            className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-white"
          >
            <Printer size={16} />
            {label('printReport')}
          </button>
        </div>
      </header>

      <section className="rounded-lg border border-hairline bg-canvas p-4">
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-xs font-medium text-steel">
            {label('year')}
            <select
              value={data.year}
              onChange={(event) =>
                go({ year: Number(event.target.value), mode: 'year' })
              }
              className="mt-1 block h-11 rounded-md border border-hairline-strong bg-canvas px-3 text-sm text-ink"
            >
              {yearOptions.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-wrap gap-1 rounded-md border border-hairline bg-canvas p-1">
            {[
              { key: 'thisYear', active: thisYear, run: () => go({ year: currentYear, mode: 'year' }) },
              { key: 'lastYear', active: lastYear, run: () => go({ year: currentYear - 1, mode: 'year' }) },
              { key: 'thisMonth', active: thisMonth, run: () => go({ year: currentYear, mode: 'month' }) },
              { key: 'custom', active: custom, run: () => go({ mode: 'custom', start: customStart, end: customEnd }) },
            ].map((preset) => (
              <button
                key={preset.key}
                type="button"
                onClick={preset.run}
                className={`min-h-10 whitespace-nowrap rounded-md px-3 text-sm font-medium ${
                  preset.active
                    ? 'bg-primary text-white'
                    : 'text-steel hover:bg-surface'
                }`}
              >
                {label(preset.key)}
              </button>
            ))}
          </div>

          {custom ? (
            <div className="flex flex-wrap items-end gap-2">
              <label className="text-xs font-medium text-steel">
                {label('startDate')}
                <input
                  type="date"
                  value={customStart}
                  onChange={(event) => setCustomStart(event.target.value)}
                  className="mt-1 block h-11 rounded-md border border-hairline-strong bg-canvas px-3 text-sm text-ink"
                />
              </label>
              <label className="text-xs font-medium text-steel">
                {label('endDate')}
                <input
                  type="date"
                  value={customEnd}
                  onChange={(event) => setCustomEnd(event.target.value)}
                  className="mt-1 block h-11 rounded-md border border-hairline-strong bg-canvas px-3 text-sm text-ink"
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  go({
                    mode: 'custom',
                    start: customStart,
                    end: customEnd,
                    year: Number(customStart.slice(0, 4)) || data.year,
                  })
                }
                className="min-h-11 rounded-md border border-hairline-strong bg-canvas px-4 text-sm font-medium text-charcoal hover:bg-surface"
              >
                {label('apply')}
              </button>
            </div>
          ) : null}

          <label className="text-xs font-medium text-steel">
            {label('category')}
            <select
              value={data.filters.category}
              onChange={(event) => go({ category: event.target.value })}
              className="mt-1 block h-11 rounded-md border border-hairline-strong bg-canvas px-3 text-sm text-ink"
            >
              <option value="ALL">{label('allCategories')}</option>
              {data.categories.map((category) => (
                <option key={category.code} value={category.code}>
                  {locale === 'mm' ? category.nameMm : category.nameEn}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-medium text-steel">
            {label('channel')}
            <select
              value={data.filters.channel}
              onChange={(event) =>
                go({ channel: event.target.value as ReportChannel })
              }
              className="mt-1 block h-11 rounded-md border border-hairline-strong bg-canvas px-3 text-sm text-ink"
            >
              {CHANNELS.map((channel) => (
                <option key={channel} value={channel}>
                  {channel === 'ALL'
                    ? label('allChannels')
                    : channel === 'WALK_IN'
                      ? label('walkIn')
                      : label('online')}
                </option>
              ))}
            </select>
          </label>
        </div>

        <p className="mt-3 text-xs text-steel">
          {label('rangeLabel')}: {formatDate(data.range.start, locale)} –{' '}
          {formatDate(data.range.end, locale)} · {label('expensesNote')}
        </p>
      </section>

      <div className="flex w-fit max-w-full overflow-x-auto rounded-md border border-hairline bg-canvas p-1">
        {[
          { key: 'tabAnnual', value: 'annual' },
          { key: 'tabProducts', value: 'products' },
          { key: 'tabDemand', value: 'demand' },
          { key: 'tabSlow', value: 'slow' },
        ].map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setTab(item.value as Tab)}
            className={`min-h-11 whitespace-nowrap rounded-md px-4 text-sm font-medium ${
              tab === item.value
                ? 'bg-primary text-white'
                : 'text-steel hover:bg-surface'
            }`}
          >
            {label(item.key)}
          </button>
        ))}
      </div>

      {tab === 'annual' ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard
              label={label('annualNetSales')}
              value={formatMoney(data.annual.netSales)}
              hint={`${data.annual.invoices} ${label('invoices')} · ${data.annual.pcs} ${label('pcs')}`}
            />
            <StatCard
              label={label('annualCogs')}
              value={formatMoney(data.annual.cogs)}
              hint={`${label('grossSales')}: ${formatMoney(data.annual.grossSales)}`}
            />
            <StatCard
              label={label('annualGrossProfit')}
              value={formatMoney(data.annual.grossProfit)}
              hint={`${label('margin')}: ${data.annual.grossMargin}%`}
            />
            <StatCard
              label={label('annualExpenses')}
              value={formatMoney(data.annual.expenses)}
              hint={label('expensesNote')}
            />
            <StatCard
              label={label('annualNetProfit')}
              value={formatMoney(data.annual.netProfit)}
              hint={`${label('margin')}: ${data.annual.netMargin}%`}
              navy
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <section className="rounded-lg border border-hairline bg-canvas p-5">
              <h2 className="font-semibold text-ink">{label('chartTitle')}</h2>
              <p className="mt-1 text-sm text-steel">{label('chartHint')}</p>
              <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-steel">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-primary/80" />
                  {label('netSales')}
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#1aae39]/70" />
                  {label('netProfit')}
                </span>
              </div>
              <div className="mt-4 flex h-48 items-end gap-2 border-b border-hairline pb-2">
                {data.trend.map((month) => {
                  const sales = Number(month.netSales);
                  const profit = Number(month.netProfit);
                  return (
                    <div
                      key={month.month}
                      className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1"
                      title={`${month.label}: ${label('netSales')} ${formatMoney(
                        month.netSales,
                      )} · ${label('netProfit')} ${formatMoney(month.netProfit)}`}
                    >
                      <div className="flex h-40 w-full items-end justify-center gap-0.5">
                        <div
                          className={`w-1/2 rounded-t-sm ${
                            sales > 0 ? 'bg-primary/80' : 'bg-hairline'
                          }`}
                          style={{
                            height: `${Math.max(
                              2,
                              (Math.abs(sales) / chartMax) * 100,
                            )}%`,
                          }}
                        />
                        <div
                          className={`w-1/2 rounded-t-sm ${
                            profit > 0
                              ? 'bg-[#1aae39]/70'
                              : profit < 0
                                ? 'bg-[#e03131]/70'
                                : 'bg-hairline'
                          }`}
                          style={{
                            height: `${Math.max(
                              2,
                              (Math.abs(profit) / chartMax) * 100,
                            )}%`,
                          }}
                        />
                      </div>
                      <span className="text-[10px] tabular-nums text-steel">
                        {month.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            <div className="space-y-4">
              <section className="rounded-lg border border-hairline bg-canvas p-5">
                <h2 className="font-semibold text-ink">
                  {label('paymentMix')}
                </h2>
                <p className="mt-1 text-sm text-steel">
                  {label('paymentMixHint')}
                </p>
                <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-surface">
                  {data.paymentMix.map((row) => {
                    const share = Number(row.share);
                    if (share <= 0) return null;
                    const color =
                      row.account === 'CASH'
                        ? 'bg-[#c8a96a]'
                        : row.account === 'KBZPAY'
                          ? 'bg-[#5aa7dc]'
                          : 'bg-[#9a86d6]';
                    return (
                      <div
                        key={row.account}
                        className={`${color} h-3`}
                        style={{ width: `${share}%` }}
                      />
                    );
                  })}
                </div>
                <div className="mt-4 space-y-2">
                  {data.paymentMix.map((row) => (
                    <div
                      key={row.account}
                      className="flex items-center justify-between gap-2 text-sm"
                    >
                      <span className="text-charcoal">
                        {transactionLabel(row.account)}
                      </span>
                      <span className="flex items-center gap-3 text-steel">
                        <span className="tabular-nums text-ink">
                          {formatMoney(row.amount)}
                        </span>
                        <span className="w-12 text-right tabular-nums">
                          {row.share}%
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-lg border border-hairline bg-canvas p-5">
                <h2 className="font-semibold text-ink">
                  {label('channelSplit')}
                </h2>
                <p className="mt-1 text-sm text-steel">
                  {label('channelSplitHint')}
                </p>
                <div className="mt-4 space-y-2">
                  {data.channelSplit.map((row) => (
                    <div
                      key={row.channel}
                      className="flex items-center justify-between gap-2 rounded-md bg-surface px-3 py-2 text-sm"
                    >
                      <span className="text-charcoal">
                        {channelLabel(row.channel)}
                      </span>
                      <span className="flex items-center gap-3 text-steel">
                        <span className="tabular-nums text-ink">
                          {formatMoney(row.revenue)}
                        </span>
                        <span className="w-12 text-right tabular-nums">
                          {row.share}%
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>

          <section className="rounded-lg border border-hairline bg-canvas">
            <div className="border-b border-hairline px-5 py-4">
              <h2 className="font-semibold text-ink">{label('monthlyTable')}</h2>
              <p className="mt-1 text-sm text-steel">{label('monthlyTableHint')}</p>
            </div>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[1080px] border-collapse text-sm">
                <thead>
                  <tr className="bg-surface text-left text-xs font-semibold text-steel">
                    {[
                      'month',
                      'invoices',
                      'pcs',
                      'grossSales',
                      'refunds',
                      'netSales',
                      'cogs',
                      'grossProfit',
                      'expenses',
                      'netProfit',
                      'marginPct',
                      'closingStatus',
                    ].map((key, index) => (
                      <th
                        key={key}
                        className={`px-3 py-2 ${
                          index >= 1 && index <= 10 ? 'text-right' : ''
                        }`}
                      >
                        {label(key)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.months.map((month) => (
                    <tr
                      key={month.month}
                      className="border-t border-hairline-soft"
                    >
                      <td className="px-3 py-2 font-medium">
                        {month.label} · {String(month.month).padStart(2, '0')}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {month.invoices}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {month.pcs}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatMoney(month.grossSales)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatMoney(month.refunds)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatMoney(month.netSales)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatMoney(month.cogs)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatMoney(month.grossProfit)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatMoney(month.expenses)}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">
                        {formatMoney(month.netProfit)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {month.margin}%
                      </td>
                      <td className="px-3 py-2">
                        <LockedBadge
                          locked={month.locked}
                          label={month.locked ? label('locked') : label('open')}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-hairline bg-surface font-semibold">
                    <td className="px-3 py-2">{label('annualTotal')}</td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {data.annual.invoices}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {data.annual.pcs}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatMoney(data.annual.grossSales)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatMoney(data.annual.refunds)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatMoney(data.annual.netSales)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatMoney(data.annual.cogs)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatMoney(data.annual.grossProfit)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatMoney(data.annual.expenses)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatMoney(data.annual.netProfit)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {data.annual.grossMargin}%
                    </td>
                    <td className="px-3 py-2" />
                  </tr>
                </tfoot>
              </table>
            </div>
            <div className="divide-y divide-hairline-soft md:hidden">
              {data.months.map((month) => (
                <div key={month.month} className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">
                      {month.label} · {String(month.month).padStart(2, '0')}
                    </span>
                    <LockedBadge
                      locked={month.locked}
                      label={month.locked ? label('locked') : label('open')}
                    />
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                    <span className="text-steel">
                      {label('netSales')}{' '}
                      <b className="tabular-nums text-ink">
                        {formatMoney(month.netSales)}
                      </b>
                    </span>
                    <span className="text-steel">
                      {label('netProfit')}{' '}
                      <b className="tabular-nums text-ink">
                        {formatMoney(month.netProfit)}
                      </b>
                    </span>
                    <span className="text-steel">
                      {label('invoices')}{' '}
                      <b className="tabular-nums text-ink">{month.invoices}</b>
                    </span>
                    <span className="text-steel">
                      {label('margin')}{' '}
                      <b className="tabular-nums text-ink">{month.margin}%</b>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {tab === 'products' ? (
        <div className="space-y-4">
          <section className="rounded-lg border border-hairline bg-canvas p-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-semibold text-ink">
                  {label('productPerformance')}
                </h2>
                <p className="mt-1 text-sm text-steel">
                  {label('productPerformanceHint')}
                </p>
              </div>
              <div className="flex flex-wrap gap-1 rounded-md border border-hairline bg-canvas p-1">
                {[
                  'sortVolume',
                  'sortRevenue',
                  'sortProfit',
                ].map((key) => {
                  const value = key.replace('sort', '').toLowerCase() as ProductSort;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setProductSort(value)}
                      className={`min-h-10 whitespace-nowrap rounded-md px-3 text-sm font-medium ${
                        productSort === value
                          ? 'bg-primary text-white'
                          : 'text-steel hover:bg-surface'
                      }`}
                    >
                      {label(key)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 hidden overflow-x-auto md:block">
              <table className="w-full min-w-[860px] border-collapse text-sm">
                <thead>
                  <tr className="bg-surface text-left text-xs font-semibold text-steel">
                    <th className="px-3 py-2">{label('product')}</th>
                    <th className="px-3 py-2">{label('categoryCol')}</th>
                    <th className="px-3 py-2 text-right">{label('pcsSold')}</th>
                    <th className="px-3 py-2 text-right">{label('netRevenue')}</th>
                    <th className="px-3 py-2 text-right">{label('cogs')}</th>
                    <th className="px-3 py-2 text-right">
                      {label('grossProfit')}
                    </th>
                    <th className="px-3 py-2 text-right">{label('marginCol')}</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedProducts.map((product) => (
                    <tr
                      key={product.productId}
                      className="border-t border-hairline-soft"
                    >
                      <td className="px-3 py-2">
                        <span className="block font-medium">{product.nameEn}</span>
                        <span className="mm block text-xs text-steel">
                          {product.nameMm}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-steel">
                        {locale === 'mm'
                          ? product.categoryNameMm
                          : product.categoryNameEn}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {product.pcs}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatMoney(product.netRevenue)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatMoney(product.cogs)}
                      </td>
                      <td className="px-3 py-2 text-right font-medium tabular-nums">
                        {formatMoney(product.grossProfit)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {product.margin}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 divide-y divide-hairline-soft md:hidden">
              {sortedProducts.map((product) => (
                <div key={product.productId} className="py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">{product.nameEn}</p>
                      <p className="mm text-xs text-steel">{product.nameMm}</p>
                    </div>
                    <span className="rounded-md bg-tint-gray px-2 py-1 text-xs">
                      {product.pcs} {label('pcs')}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                    <span className="text-steel">
                      {label('netRevenue')}{' '}
                      <b className="tabular-nums text-ink">
                        {formatMoney(product.netRevenue)}
                      </b>
                    </span>
                    <span className="text-steel">
                      {label('grossProfit')}{' '}
                      <b className="tabular-nums text-ink">
                        {formatMoney(product.grossProfit)}
                      </b>
                    </span>
                  </div>
                </div>
              ))}
            </div>
            {sortedProducts.length === 0 ? (
              <p className="mt-4 text-sm text-steel">{label('noProducts')}</p>
            ) : null}
          </section>

          <section className="rounded-lg border border-hairline bg-canvas">
            <div className="border-b border-hairline px-5 py-4">
              <h2 className="font-semibold text-ink">
                {label('categoryPerformance')}
              </h2>
              <p className="mt-1 text-sm text-steel">
                {label('categoryPerformanceHint')}
              </p>
            </div>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-surface text-left text-xs font-semibold text-steel">
                    <th className="px-3 py-2">{label('categoryCol')}</th>
                    <th className="px-3 py-2 text-right">{label('pcsSold')}</th>
                    <th className="px-3 py-2 text-right">{label('netRevenue')}</th>
                    <th className="px-3 py-2 text-right">
                      {label('grossProfit')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.categoryPerformance.map((category) => (
                    <tr
                      key={category.code}
                      className="border-t border-hairline-soft"
                    >
                      <td className="px-3 py-2">
                        <span className="block font-medium">
                          {locale === 'mm' ? category.nameMm : category.nameEn}
                        </span>
                        <span className="font-mono text-xs text-steel">
                          {category.code}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {category.pcs}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatMoney(category.netRevenue)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatMoney(category.grossProfit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-hairline-soft md:hidden">
              {data.categoryPerformance.map((category) => (
                <div
                  key={category.code}
                  className="flex items-center justify-between gap-3 p-4 text-sm"
                >
                  <span className="font-medium">
                    {locale === 'mm' ? category.nameMm : category.nameEn}
                  </span>
                  <span className="text-right text-xs text-steel">
                    <span className="block tabular-nums text-ink">
                      {formatMoney(category.netRevenue)}
                    </span>
                    <span className="tabular-nums">
                      {category.pcs} {label('pcs')}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {tab === 'demand' ? (
        <div className="space-y-4">
          <section className="rounded-lg border border-hairline bg-canvas p-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-semibold text-ink">
                  {label('sizeColorDemand')}
                </h2>
                <p className="mt-1 text-sm text-steel">
                  {label('sizeColorDemandHint')}
                </p>
              </div>
              <label className="text-xs font-medium text-steel">
                {label('selectCategory')}
                <select
                  value={selectedDemand?.code ?? ''}
                  onChange={(event) => setDemandCategory(event.target.value)}
                  className="mt-1 block h-11 rounded-md border border-hairline-strong bg-canvas px-3 text-sm text-ink"
                >
                  {data.demand.map((category) => (
                    <option key={category.code} value={category.code}>
                      {locale === 'mm' ? category.nameMm : category.nameEn}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          {selectedDemand ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="rounded-lg border border-hairline bg-canvas p-5">
                <h2 className="font-semibold text-ink">
                  {label('sizeBreakdown')}
                </h2>
                <p className="mt-1 text-sm text-steel">
                  {label('sizeBreakdownHint')}
                </p>
                <div className="mt-4 space-y-2">
                  {selectedDemand.sizes.map((size) => {
                    const share =
                      sizeTotal > 0
                        ? (Math.max(0, size.pcs) / sizeTotal) * 100
                        : 0;
                    return (
                      <div
                        key={size.size}
                        className="grid grid-cols-[52px_minmax(0,1fr)_64px_56px] items-center gap-2 text-sm"
                      >
                        <span className="font-mono text-xs text-charcoal">
                          {size.size}
                        </span>
                        <span className="h-3 overflow-hidden rounded-full bg-surface">
                          <span
                            className="block h-3 rounded-full bg-primary"
                            style={{ width: `${share}%` }}
                          />
                        </span>
                        <span className="text-right tabular-nums text-ink">
                          {size.pcs}
                        </span>
                        <span className="text-right tabular-nums text-steel">
                          {share.toFixed(1)}%
                        </span>
                      </div>
                    );
                  })}
                  {selectedDemand.sizes.length === 0 ? (
                    <p className="text-sm text-steel">{label('noDemand')}</p>
                  ) : null}
                </div>
              </section>

              <section className="rounded-lg border border-hairline bg-canvas p-5">
                <h2 className="font-semibold text-ink">
                  {label('colorBreakdown')}
                </h2>
                <p className="mt-1 text-sm text-steel">
                  {label('colorBreakdownHint')}
                </p>
                <div className="mt-4 space-y-2">
                  {selectedDemand.colors.map((color) => {
                    const share =
                      colorTotal > 0
                        ? (Math.max(0, color.pcs) / colorTotal) * 100
                        : 0;
                    return (
                      <div
                        key={color.code}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface px-3 py-2 text-sm"
                      >
                        <span>
                          <span className="block font-medium text-charcoal">
                            {locale === 'mm' ? color.nameMm : color.nameEn}
                          </span>
                          <span className="font-mono text-xs text-steel">
                            {color.code}
                          </span>
                        </span>
                        <span className="flex items-center gap-3 text-xs text-steel">
                          <span className="tabular-nums text-ink">
                            {formatMoney(color.netRevenue)}
                          </span>
                          <span className="w-12 text-right tabular-nums">
                            {share.toFixed(1)}%
                          </span>
                        </span>
                      </div>
                    );
                  })}
                  {selectedDemand.colors.length === 0 ? (
                    <p className="text-sm text-steel">{label('noDemand')}</p>
                  ) : null}
                </div>
              </section>
            </div>
          ) : (
            <p className="rounded-lg border border-hairline bg-canvas p-6 text-sm text-steel">
              {label('noDemand')}
            </p>
          )}
        </div>
      ) : null}

      {tab === 'slow' ? (
        <div className="space-y-4">
          <section className="rounded-lg border border-hairline bg-canvas p-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-semibold text-ink">{label('slowStock')}</h2>
                <p className="mt-1 text-sm text-steel">
                  {label('slowStockHint')}
                </p>
              </div>
              <div className="flex flex-wrap gap-1 rounded-md border border-hairline bg-canvas p-1">
                {[30, 60, 90].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setThreshold(days as 30 | 60 | 90)}
                    className={`min-h-10 rounded-md px-3 text-sm font-medium ${
                      threshold === days
                        ? 'bg-primary text-white'
                        : 'text-steel hover:bg-surface'
                    }`}
                  >
                    {days} {label('days')}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <StatCard
                label={label('tiedCapital')}
                value={formatMoney(String(tiedCapital))}
                hint={`${slowRows.length} ${label('slowCount')}`}
              />
              <StatCard
                label={label('threshold')}
                value={`${threshold} ${label('days')}`}
                hint={label('slowStockHint')}
              />
            </div>
          </section>

          <section className="rounded-lg border border-hairline bg-canvas">
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[960px] border-collapse text-sm">
                <thead>
                  <tr className="bg-surface text-left text-xs font-semibold text-steel">
                    <th className="px-3 py-2">{label('itemCode')}</th>
                    <th className="px-3 py-2">{label('productCol')}</th>
                    <th className="px-3 py-2">{label('categoryCol')}</th>
                    <th className="px-3 py-2">{label('colorSize')}</th>
                    <th className="px-3 py-2 text-right">
                      {label('remainingPcs')}
                    </th>
                    <th className="px-3 py-2 text-right">
                      {label('stockValue')}
                    </th>
                    <th className="px-3 py-2">{label('lastSold')}</th>
                  </tr>
                </thead>
                <tbody>
                  {slowRows.map((row) => (
                    <tr
                      key={row.variantId}
                      className="border-t border-hairline-soft"
                    >
                      <td className="px-3 py-2 font-mono text-xs">
                        {row.itemCode}
                      </td>
                      <td className="px-3 py-2">
                        <span className="block font-medium">{row.nameEn}</span>
                        <span className="mm block text-xs text-steel">
                          {row.nameMm}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-steel">
                        {locale === 'mm'
                          ? row.categoryNameMm
                          : row.categoryNameEn}
                      </td>
                      <td className="px-3 py-2 text-steel">
                        {row.colorCode} / {row.size}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {row.pcs}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatMoney(row.stockValue)}
                      </td>
                      <td className="px-3 py-2 text-steel">
                        {row.lastSold ? (
                          <>
                            <span className="block">
                              {formatDate(row.lastSold, locale)}
                            </span>
                            <span className="text-xs">
                              {row.daysIdle} {label('daysIdle')}
                            </span>
                          </>
                        ) : (
                          <span className="rounded-md bg-tint-rose px-2 py-1 text-xs text-[#9b1c1c]">
                            {label('neverSold')}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-hairline-soft md:hidden">
              {slowRows.map((row) => (
                <div key={row.variantId} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs">{row.itemCode}</p>
                      <p className="mt-1 text-sm font-medium">{row.nameEn}</p>
                      <p className="mm text-xs text-steel">{row.nameMm}</p>
                    </div>
                    <span className="rounded-md bg-tint-gray px-2 py-1 text-xs tabular-nums">
                      {row.pcs} {label('pcs')}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-steel">
                      {row.colorCode} / {row.size} · {formatMoney(row.stockValue)}
                    </span>
                    <span className="text-steel">
                      {row.lastSold
                        ? `${formatDate(row.lastSold, locale)} · ${row.daysIdle} ${label(
                            'daysIdle',
                          )}`
                        : label('neverSold')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            {slowRows.length === 0 ? (
              <p className="p-6 text-sm text-steel">{label('noSlow')}</p>
            ) : null}
          </section>
        </div>
      ) : null}

      {printOpen && typeof document !== 'undefined'
        ? createPortal(
            <div className="report-print-layer fixed inset-0 z-50 flex items-end justify-center bg-primary/40 sm:items-center sm:p-4">
              <style>{`@media print { @page { size: A4 portrait; margin: 12mm; } body { width: auto !important; } }`}</style>
              <div className="report-statement max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-t-xl border border-hairline bg-canvas p-5 sm:rounded-lg">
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
                      <p className="text-sm text-steel">{label('printHint')}</p>
                      <h2 className="mt-1 text-xl font-semibold text-ink">
                        {label('reportTitle')}
                      </h2>
                      <p className="mt-1 text-sm text-steel">
                        {data.branch.name}
                        {data.branch.address ? ` · ${data.branch.address}` : ''}
                        {data.branch.phone ? ` · ${data.branch.phone}` : ''}
                      </p>
                      <p className="mt-1 text-xs text-steel">
                        {formatDate(data.range.start, locale)} –{' '}
                        {formatDate(data.range.end, locale)} · {data.year}
                      </p>
                    </div>
                  </div>
                  <div className="print-hide flex gap-2">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex min-h-11 items-center gap-2 rounded-md border border-hairline-strong px-3 text-sm font-medium text-charcoal hover:bg-surface"
                    >
                      <Printer size={16} />
                      {label('printReport')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrintOpen(false)}
                      className="rounded-md p-2 text-steel hover:bg-surface"
                      aria-label={label('close')}
                    >
                      <X size={18} />
                    </button>
                  </div>
                </div>

                <div className="mt-4 border-y border-hairline py-3 text-sm">
                  <span className="font-semibold">
                    {tab === 'annual'
                      ? label('tabAnnual')
                      : tab === 'products'
                        ? label('tabProducts')
                        : tab === 'demand'
                          ? label('tabDemand')
                          : label('tabSlow')}
                  </span>
                  <span className="text-steel">
                    {' '}
                    · {label('rangeLabel')}: {formatDate(data.range.start, locale)} –{' '}
                    {formatDate(data.range.end, locale)}
                  </span>
                </div>

                {tab === 'annual' ? (
                  <div className="mt-4 space-y-4">
                    <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
                      {[
                        ['annualNetSales', data.annual.netSales],
                        ['annualCogs', data.annual.cogs],
                        ['annualGrossProfit', data.annual.grossProfit],
                        ['annualExpenses', data.annual.expenses],
                        ['annualNetProfit', data.annual.netProfit],
                      ].map(([key, value]) => (
                        <div key={key} className="rounded-md border border-hairline p-3">
                          <p className="text-xs text-steel">{label(key)}</p>
                          <p className="mt-1 font-semibold tabular-nums">
                            {formatMoney(value)}
                          </p>
                        </div>
                      ))}
                    </div>
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr className="bg-surface text-left font-semibold text-steel">
                          {[
                            'month',
                            'invoices',
                            'pcs',
                            'grossSales',
                            'refunds',
                            'netSales',
                            'cogs',
                            'grossProfit',
                            'expenses',
                            'netProfit',
                            'marginPct',
                          ].map((key) => (
                            <th key={key} className="px-2 py-1">
                              {label(key)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {data.months.map((month) => (
                          <tr key={month.month} className="border-t border-hairline-soft">
                            <td className="px-2 py-1">{month.label}</td>
                            <td className="px-2 py-1 text-right tabular-nums">{month.invoices}</td>
                            <td className="px-2 py-1 text-right tabular-nums">{month.pcs}</td>
                            <td className="px-2 py-1 text-right tabular-nums">{formatMoney(month.grossSales)}</td>
                            <td className="px-2 py-1 text-right tabular-nums">{formatMoney(month.refunds)}</td>
                            <td className="px-2 py-1 text-right tabular-nums">{formatMoney(month.netSales)}</td>
                            <td className="px-2 py-1 text-right tabular-nums">{formatMoney(month.cogs)}</td>
                            <td className="px-2 py-1 text-right tabular-nums">{formatMoney(month.grossProfit)}</td>
                            <td className="px-2 py-1 text-right tabular-nums">{formatMoney(month.expenses)}</td>
                            <td className="px-2 py-1 text-right font-semibold tabular-nums">{formatMoney(month.netProfit)}</td>
                            <td className="px-2 py-1 text-right tabular-nums">{month.margin}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}

                {tab === 'products' ? (
                  <table className="mt-4 w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-surface text-left font-semibold text-steel">
                        <th className="px-2 py-1">{label('product')}</th>
                        <th className="px-2 py-1">{label('categoryCol')}</th>
                        <th className="px-2 py-1 text-right">{label('pcsSold')}</th>
                        <th className="px-2 py-1 text-right">{label('netRevenue')}</th>
                        <th className="px-2 py-1 text-right">{label('cogs')}</th>
                        <th className="px-2 py-1 text-right">{label('grossProfit')}</th>
                        <th className="px-2 py-1 text-right">{label('marginCol')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedProducts.map((product) => (
                        <tr key={product.productId} className="border-t border-hairline-soft">
                          <td className="px-2 py-1">{product.nameEn} / {product.nameMm}</td>
                          <td className="px-2 py-1">{locale === 'mm' ? product.categoryNameMm : product.categoryNameEn}</td>
                          <td className="px-2 py-1 text-right tabular-nums">{product.pcs}</td>
                          <td className="px-2 py-1 text-right tabular-nums">{formatMoney(product.netRevenue)}</td>
                          <td className="px-2 py-1 text-right tabular-nums">{formatMoney(product.cogs)}</td>
                          <td className="px-2 py-1 text-right tabular-nums">{formatMoney(product.grossProfit)}</td>
                          <td className="px-2 py-1 text-right tabular-nums">{product.margin}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : null}

                {tab === 'demand' && selectedDemand ? (
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div>
                      <h3 className="text-sm font-semibold">{label('sizeBreakdown')}</h3>
                      <table className="mt-2 w-full border-collapse text-xs">
                        <tbody>
                          {selectedDemand.sizes.map((size) => (
                            <tr key={size.size} className="border-t border-hairline-soft">
                              <td className="px-2 py-1 font-mono">{size.size}</td>
                              <td className="px-2 py-1 text-right tabular-nums">{size.pcs}</td>
                              <td className="px-2 py-1 text-right tabular-nums">
                                {sizeTotal > 0 ? ((Math.max(0, size.pcs) / sizeTotal) * 100).toFixed(1) : '0.0'}%
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold">{label('colorBreakdown')}</h3>
                      <table className="mt-2 w-full border-collapse text-xs">
                        <tbody>
                          {selectedDemand.colors.map((color) => (
                            <tr key={color.code} className="border-t border-hairline-soft">
                              <td className="px-2 py-1">{color.nameEn} / {color.nameMm}</td>
                              <td className="px-2 py-1 text-right tabular-nums">{color.pcs}</td>
                              <td className="px-2 py-1 text-right tabular-nums">{formatMoney(color.netRevenue)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : null}

                {tab === 'slow' ? (
                  <table className="mt-4 w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-surface text-left font-semibold text-steel">
                        <th className="px-2 py-1">{label('itemCode')}</th>
                        <th className="px-2 py-1">{label('productCol')}</th>
                        <th className="px-2 py-1">{label('colorSize')}</th>
                        <th className="px-2 py-1 text-right">{label('remainingPcs')}</th>
                        <th className="px-2 py-1 text-right">{label('stockValue')}</th>
                        <th className="px-2 py-1">{label('lastSold')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {slowRows.map((row) => (
                        <tr key={row.variantId} className="border-t border-hairline-soft">
                          <td className="px-2 py-1 font-mono">{row.itemCode}</td>
                          <td className="px-2 py-1">{row.nameEn} / {row.nameMm}</td>
                          <td className="px-2 py-1">{row.colorCode} / {row.size}</td>
                          <td className="px-2 py-1 text-right tabular-nums">{row.pcs}</td>
                          <td className="px-2 py-1 text-right tabular-nums">{formatMoney(row.stockValue)}</td>
                          <td className="px-2 py-1">
                            {row.lastSold ? formatDate(row.lastSold, locale) : label('neverSold')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : null}

                <p className="mt-5 text-xs text-steel">
                  {label('generatedAt')}:{' '}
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
