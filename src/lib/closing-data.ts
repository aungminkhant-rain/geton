import 'server-only';
import { PeriodStatus, PeriodType, Prisma } from '@prisma/client';
import { assertOwner, requireOwner } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  calculateClosingSummary,
  money,
  periodBounds,
  yearBounds,
  type ClosingSummary,
} from '@/lib/closing';

export type ClosingSummaryDto = {
  openingStock: string;
  closingStock: string;
  grossSales: string;
  refunds: string;
  netSales: string;
  cogs: string;
  grossProfit: string;
  expenses: string;
  netProfit: string;
  kbz: string;
  aya: string;
  cash: string;
  openReceivableCount: number;
  openReceivables: string;
  openPayableCount: number;
  openPayables: string;
};

export type ClosingPeriodType = 'MONTHLY' | 'ANNUAL';

export type ClosingPeriodRow = {
  id: string;
  type: ClosingPeriodType;
  start: string;
  end: string;
  netSales: string;
  cogs: string;
  grossProfit: string;
  expenses: string;
  netProfit: string;
  openingStock: string;
  closingStock: string;
  kbz: string;
  aya: string;
  cash: string;
  closedAt: string | null;
};

export type MonthlyReadinessRow = {
  month: number;
  status: 'LOCKED' | 'OPEN';
  netProfit: string | null;
  periodId: string | null;
};

export type AnnualRollup = {
  openingStock: string;
  closingStock: string;
  netSales: string;
  cogs: string;
  grossProfit: string;
  expenses: string;
  netProfit: string;
  kbz: string;
  aya: string;
  cash: string;
  locked: boolean;
};

export type ClosingData = {
  year: number;
  month: number;
  branchName: string;
  branchAddress: string;
  branchPhone: string;
  summary: ClosingSummaryDto;
  annual: AnnualRollup;
  months: MonthlyReadinessRow[];
  history: ClosingPeriodRow[];
  currentMonthLocked: boolean;
  currentYearLocked: boolean;
  lockedMonths: number;
  unlockedMonths: number[];
};

function summaryDto(summary: ClosingSummary): ClosingSummaryDto {
  return {
    openingStock: money(summary.openingStock),
    closingStock: money(summary.closingStock),
    grossSales: money(summary.grossSales),
    refunds: money(summary.refunds),
    netSales: money(summary.netSales),
    cogs: money(summary.cogs),
    grossProfit: money(summary.grossProfit),
    expenses: money(summary.expenses),
    netProfit: money(summary.netProfit),
    kbz: money(summary.kbz),
    aya: money(summary.aya),
    cash: money(summary.cash),
    openReceivableCount: summary.openReceivableCount,
    openReceivables: money(summary.openReceivables),
    openPayableCount: summary.openPayableCount,
    openPayables: money(summary.openPayables),
  };
}

function annualRollup(
  summary: ClosingSummary,
  locked: boolean,
): AnnualRollup {
  return {
    openingStock: money(summary.openingStock),
    closingStock: money(summary.closingStock),
    netSales: money(summary.netSales),
    cogs: money(summary.cogs),
    grossProfit: money(summary.grossProfit),
    expenses: money(summary.expenses),
    netProfit: money(summary.netProfit),
    kbz: money(summary.kbz),
    aya: money(summary.aya),
    cash: money(summary.cash),
    locked,
  };
}

export async function getClosingData(year: number, month: number): Promise<ClosingData> {
  const user = await requireOwner();
  assertOwner(user);

  const monthRange = periodBounds(year, month);
  const yearRange = yearBounds(year);
  const now = new Date();

  const [summary, annualLive, periods] = await Promise.all([
    calculateClosingSummary(
      prisma,
      user.branchId,
      monthRange.start,
      monthRange.end,
    ),
    calculateClosingSummary(
      prisma,
      user.branchId,
      yearRange.start,
      yearRange.end,
    ),
    prisma.accountingPeriod.findMany({
      where: { branchId: user.branchId },
      orderBy: [{ startDate: 'desc' }, { periodType: 'asc' }],
    }),
  ]);

  const monthlyForYear = periods.filter(
    (row) =>
      row.periodType === PeriodType.MONTHLY &&
      row.startDate.getUTCFullYear() === year,
  );

  const lockedMonthlyByMonth = new Map<number, (typeof monthlyForYear)[number]>();
  for (const row of monthlyForYear) {
    if (row.status === PeriodStatus.LOCKED) {
      lockedMonthlyByMonth.set(row.startDate.getUTCMonth() + 1, row);
    }
  }

  const months: MonthlyReadinessRow[] = Array.from({ length: 12 }, (_, index) => {
    const monthNumber = index + 1;
    const row = lockedMonthlyByMonth.get(monthNumber);
    return {
      month: monthNumber,
      status: row ? 'LOCKED' : 'OPEN',
      netProfit: row ? money(row.netProfit) : null,
      periodId: row?.id ?? null,
    };
  });

  const annualLockedRow = periods.find(
    (row) =>
      row.periodType === PeriodType.ANNUAL &&
      row.status === PeriodStatus.LOCKED &&
      row.startDate.getUTCFullYear() === year,
  );

  const annualSummary: ClosingSummary = annualLockedRow
    ? {
        openingStock: annualLockedRow.openingStockValue,
        closingStock: annualLockedRow.closingStockValue,
        grossSales: annualLockedRow.totalSales,
        refunds: new Prisma.Decimal(0),
        netSales: annualLockedRow.totalSales,
        cogs: annualLockedRow.totalCogs,
        grossProfit: annualLockedRow.grossProfit,
        expenses: annualLockedRow.totalExpenses,
        netProfit: annualLockedRow.netProfit,
        kbz: annualLockedRow.endingKbzBalance,
        aya: annualLockedRow.endingAyaBalance,
        cash: annualLockedRow.endingCashBalance,
        openReceivableCount: 0,
        openReceivables: new Prisma.Decimal(0),
        openPayableCount: 0,
        openPayables: new Prisma.Decimal(0),
      }
    : annualLive;

  const history: ClosingPeriodRow[] = periods
    .filter((row) => row.status === PeriodStatus.LOCKED)
    .map((row) => ({
      id: row.id,
      type: row.periodType,
      start: row.startDate.toISOString(),
      end: row.endDate.toISOString(),
      netSales: money(row.totalSales),
      cogs: money(row.totalCogs),
      grossProfit: money(row.grossProfit),
      expenses: money(row.totalExpenses),
      netProfit: money(row.netProfit),
      openingStock: money(row.openingStockValue),
      closingStock: money(row.closingStockValue),
      kbz: money(row.endingKbzBalance),
      aya: money(row.endingAyaBalance),
      cash: money(row.endingCashBalance),
      closedAt: row.closedAt?.toISOString() ?? null,
    }));

  const currentMonthLocked = periods.some(
    (row) =>
      row.periodType === PeriodType.MONTHLY &&
      row.status === PeriodStatus.LOCKED &&
      row.startDate.getUTCFullYear() === now.getUTCFullYear() &&
      row.startDate.getUTCMonth() === now.getUTCMonth(),
  );

  const currentYearLocked = periods.some(
    (row) =>
      row.periodType === PeriodType.ANNUAL &&
      row.status === PeriodStatus.LOCKED &&
      row.startDate.getUTCFullYear() === now.getUTCFullYear(),
  );

  const unlockedMonths = months
    .filter((row) => row.status !== 'LOCKED')
    .map((row) => row.month);

  return {
    year,
    month,
    branchName: user.branchName,
    branchAddress: user.branchAddress ?? '',
    branchPhone: user.branchPhone ?? '',
    summary: summaryDto(summary),
    annual: annualRollup(annualSummary, Boolean(annualLockedRow)),
    months,
    history,
    currentMonthLocked,
    currentYearLocked,
    lockedMonths: 12 - unlockedMonths.length,
    unlockedMonths,
  };
}
