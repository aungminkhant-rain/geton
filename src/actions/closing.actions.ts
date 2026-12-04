'use server';

import { z } from 'zod';
import { PeriodStatus, PeriodType, Prisma } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { assertOwner, requireOwner } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logSystemEvent } from '@/lib/audit';
import {
  calculateClosingSummary,
  periodBounds,
  yearBounds,
  zero,
} from '@/lib/closing';

const monthSchema = z.object({
  year: z.coerce.number().int().min(2000).max(2200),
  month: z.coerce.number().int().min(1).max(12),
});

const yearSchema = z.object({
  year: z.coerce.number().int().min(2000).max(2200),
});

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const TX_OPTIONS = { maxWait: 10_000, timeout: 20_000 } as const;

export type ClosingActionResult = { ok: true } | { ok: false; error: string };

function formatError(error: unknown): string {
  if (error instanceof z.ZodError) {
    return error.issues[0]?.message ?? 'Invalid period selection.';
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') return 'This period is already closed.';
    if (error.code === 'P2028') return 'Request timed out. Please try again.';
  }
  if (error instanceof Error && error.message) return error.message;
  return 'Unable to close period. Please try again.';
}

function revalidateClosingViews(): void {
  for (const locale of ['en', 'mm'] as const) {
    revalidatePath(`/${locale}/owner/closing`);
    revalidatePath(`/${locale}/owner/dashboard`);
    revalidatePath(`/${locale}/owner/reports`);
    revalidatePath(`/${locale}/owner/logs`);
  }
}

export async function closeMonthlyPeriod(
  input: z.input<typeof monthSchema>,
): Promise<ClosingActionResult> {
  const user = await requireOwner();
  try {
    assertOwner(user);

    const data = monthSchema.parse(input);
    const { start, end } = periodBounds(data.year, data.month);

    await prisma.$transaction(async (tx) => {
      const existing = await tx.accountingPeriod.findUnique({
        where: {
          branchId_periodType_startDate_endDate: {
            branchId: user.branchId,
            periodType: PeriodType.MONTHLY,
            startDate: start,
            endDate: end,
          },
        },
        select: { id: true, status: true },
      });

      if (existing?.status === PeriodStatus.LOCKED) {
        throw new Error('This month is already locked.');
      }

      const priorOpen = await tx.accountingPeriod.findFirst({
        where: {
          branchId: user.branchId,
          periodType: PeriodType.MONTHLY,
          status: PeriodStatus.OPEN,
          endDate: { lt: start },
        },
        select: { startDate: true },
      });
      if (priorOpen) {
        throw new Error(
          `Close prior open month (${priorOpen.startDate.toISOString().slice(0, 7)}) first.`,
        );
      }

      const summary = await calculateClosingSummary(tx, user.branchId, start, end, {
        sequential: true,
      });

      const payload = {
        status: PeriodStatus.LOCKED,
        openingStockValue: summary.openingStock,
        closingStockValue: summary.closingStock,
        totalSales: summary.netSales,
        totalCogs: summary.cogs,
        grossProfit: summary.grossProfit,
        totalExpenses: summary.expenses,
        netProfit: summary.netProfit,
        endingKbzBalance: summary.kbz,
        endingAyaBalance: summary.aya,
        endingCashBalance: summary.cash,
        closedById: user.id,
        closedAt: new Date(),
      };

      const period = existing
        ? await tx.accountingPeriod.update({
            where: { id: existing.id },
            data: payload,
          })
        : await tx.accountingPeriod.create({
            data: {
              branchId: user.branchId,
              periodType: PeriodType.MONTHLY,
              startDate: start,
              endDate: end,
              ...payload,
            },
          });

      await logSystemEvent(tx, {
        branchId: user.branchId,
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'MONTHLY_PERIOD_CLOSED',
        entityType: 'ACCOUNTING_PERIOD',
        entityId: period.id,
        summary: `Closed ${data.year}-${String(data.month).padStart(2, '0')} monthly period`,
        metadata: {
          periodType: 'MONTHLY',
          year: data.year,
          month: data.month,
          startDate: start.toISOString(),
          endDate: end.toISOString(),
          grossSales: summary.grossSales.toString(),
          refunds: summary.refunds.toString(),
          netSales: summary.netSales.toString(),
          cogs: summary.cogs.toString(),
          grossProfit: summary.grossProfit.toString(),
          expenses: summary.expenses.toString(),
          netProfit: summary.netProfit.toString(),
          endingKbzBalance: summary.kbz.toString(),
          endingAyaBalance: summary.aya.toString(),
          endingCashBalance: summary.cash.toString(),
        },
      });
    }, TX_OPTIONS);

    revalidateClosingViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}

export async function closeAnnualPeriod(
  input: z.input<typeof yearSchema>,
): Promise<ClosingActionResult> {
  const user = await requireOwner();
  try {
    assertOwner(user);

    const data = yearSchema.parse(input);
    const { start, end } = yearBounds(data.year);

    await prisma.$transaction(async (tx) => {
      const existing = await tx.accountingPeriod.findUnique({
        where: {
          branchId_periodType_startDate_endDate: {
            branchId: user.branchId,
            periodType: PeriodType.ANNUAL,
            startDate: start,
            endDate: end,
          },
        },
        select: { id: true, status: true },
      });

      if (existing?.status === PeriodStatus.LOCKED) {
        throw new Error('This year is already locked.');
      }

      const months = await tx.accountingPeriod.findMany({
        where: {
          branchId: user.branchId,
          periodType: PeriodType.MONTHLY,
          status: PeriodStatus.LOCKED,
          startDate: { gte: start },
          endDate: { lte: end },
        },
        orderBy: { startDate: 'asc' },
      });

      const lockedMonths = new Set(months.map((row) => row.startDate.getUTCMonth() + 1));
      const unlockedMonths = MONTH_NAMES.filter((_, index) => !lockedMonths.has(index + 1));

      if (months.length !== 12 || unlockedMonths.length > 0) {
        throw new Error(
          `All 12 monthly periods must be locked before annual closing. Unlocked: ${
            unlockedMonths.length > 0 ? unlockedMonths.join(', ') : 'unknown'
          }.`,
        );
      }

      const sum = (
        key:
          | 'totalSales'
          | 'totalCogs'
          | 'grossProfit'
          | 'totalExpenses'
          | 'netProfit',
      ): Prisma.Decimal =>
        months.reduce((total, row) => total.add(row[key]), zero());

      const first = months[0];
      const last = months[months.length - 1];

      const annualPayload = {
        status: PeriodStatus.LOCKED,
        openingStockValue: first.openingStockValue,
        closingStockValue: last.closingStockValue,
        totalSales: sum('totalSales'),
        totalCogs: sum('totalCogs'),
        grossProfit: sum('grossProfit'),
        totalExpenses: sum('totalExpenses'),
        netProfit: sum('netProfit'),
        endingKbzBalance: last.endingKbzBalance,
        endingAyaBalance: last.endingAyaBalance,
        endingCashBalance: last.endingCashBalance,
        closedById: user.id,
        closedAt: new Date(),
      };

      const period = existing
        ? await tx.accountingPeriod.update({
            where: { id: existing.id },
            data: annualPayload,
          })
        : await tx.accountingPeriod.create({
            data: {
              branchId: user.branchId,
              periodType: PeriodType.ANNUAL,
              startDate: start,
              endDate: end,
              ...annualPayload,
            },
          });

      await logSystemEvent(tx, {
        branchId: user.branchId,
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'ANNUAL_PERIOD_CLOSED',
        entityType: 'ACCOUNTING_PERIOD',
        entityId: period.id,
        summary: `Closed ${data.year} annual period`,
        metadata: {
          periodType: 'ANNUAL',
          year: data.year,
          startDate: start.toISOString(),
          endDate: end.toISOString(),
          monthsLocked: 12,
          netSales: sum('totalSales').toString(),
          cogs: sum('totalCogs').toString(),
          grossProfit: sum('grossProfit').toString(),
          expenses: sum('totalExpenses').toString(),
          netProfit: sum('netProfit').toString(),
          endingKbzBalance: last.endingKbzBalance.toString(),
          endingAyaBalance: last.endingAyaBalance.toString(),
          endingCashBalance: last.endingCashBalance.toString(),
        },
      });
    }, TX_OPTIONS);

    revalidateClosingViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}
