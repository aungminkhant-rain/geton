import 'server-only';
import {
  DeliveryStatus,
  LedgerSource,
  PeriodStatus,
  PeriodType,
  Prisma,
  ReturnType,
} from '@prisma/client';
import { assertOwner, requireOwner } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  financialTotals,
  money,
  resolveExchangeReplacementCosts,
  zero,
} from '@/lib/closing';
import { getStoreTodayUtc } from '@/lib/ledger';

export type DashboardPeriod = 'today' | 'week' | 'month' | 'year';

export type DashboardData = {
  periodKey: DashboardPeriod;
  period: { start: string; end: string };
  kpi: {
    netSales: string;
    grossSales: string;
    refunds: string;
    grossProfit: string;
    expenses: string;
    netProfit: string;
    invoices: number;
    walkIn: number;
    online: number;
    walletTotal: string;
    kbz: string;
    aya: string;
    cash: string;
    stockValue: string;
    stockPcs: number;
    lowAlerts: number;
    outAlerts: number;
  };
  trend: Array<{ label: string; value: string }>;
  mix: Array<{ account: 'KBZPAY' | 'AYAPAY' | 'CASH'; amount: string }>;
  attention: {
    orders: number;
    receivables: string;
    payables: number;
    payableDue: string;
    closingLocked: boolean;
  };
  lowStock: Array<{
    itemCode: string;
    nameEn: string;
    nameMm: string;
    colorSize: string;
    pcs: number;
  }>;
  recentSales: Array<{
    invoice: string;
    date: string;
    total: string;
    status: string;
    channel: string;
    profit: string;
  }>;
  audit: Array<{
    id: string;
    actor: string;
    action: string;
    summary: string;
    date: string;
  }>;
};

const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function addUtcDays(value: Date, days: number): Date {
  const next = new Date(value);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function dashboardRange(period: DashboardPeriod): { start: Date; end: Date } {
  const today = getStoreTodayUtc();
  if (period === 'today') return { start: today, end: today };

  if (period === 'week') {
    const mondayOffset = (today.getUTCDay() + 6) % 7;
    return { start: addUtcDays(today, -mondayOffset), end: today };
  }

  if (period === 'month') {
    return {
      start: new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1)),
      end: today,
    };
  }

  return { start: new Date(Date.UTC(today.getUTCFullYear(), 0, 1)), end: today };
}

export async function getDashboardData(
  period: DashboardPeriod,
): Promise<DashboardData> {
  const user = await requireOwner();
  assertOwner(user);

  const { start, end } = dashboardRange(period);
  const today = getStoreTodayUtc();
  const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  const monthEnd = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 0));

  const [
    sales,
    returns,
    expenseRows,
    kbzRow,
    ayaRow,
    cashRow,
    payments,
    stocks,
    openOrders,
    receivables,
    payables,
    monthPeriod,
    audit,
  ] = await Promise.all([
    prisma.sale.findMany({
      where: {
        branchId: user.branchId,
        saleDate: { gte: start, lte: end },
        deliveryStatus: { not: DeliveryStatus.CANCELLED_RETURNED },
      },
      select: {
        invoiceNo: true,
        saleDate: true,
        grandTotal: true,
        deliveryFee: true,
        paymentStatus: true,
        channel: true,
        netProfit: true,
        items: { select: { variantId: true, costSnapshot: true, pcs: true } },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.saleReturn.findMany({
      where: {
        branchId: user.branchId,
        returnDate: { gte: start, lte: end },
        originalSale: {
          deliveryStatus: { not: DeliveryStatus.CANCELLED_RETURNED },
        },
      },
      select: {
        id: true,
        returnDate: true,
        returnType: true,
        priceDifference: true,
        refundAmount: true,
        returnItems: true,
        returnedVariantId: true,
        returnedPcs: true,
        replacementVariantId: true,
        replacementPcs: true,
        originalSale: {
          select: { items: { select: { variantId: true, costSnapshot: true } } },
        },
      },
    }),
    prisma.paymentLedger.findMany({
      where: {
        branchId: user.branchId,
        entryDate: { gte: start, lte: end },
        sourceType: LedgerSource.EXPENSE,
        OR: [
          { expenseCategoryId: null },
          { expenseCategory: { isOwnerDrawing: false } },
        ],
      },
      select: { outAmount: true },
    }),
    prisma.paymentLedger.findFirst({
      where: { branchId: user.branchId, account: 'KBZPAY', entryDate: { lte: end } },
      orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
      select: { runningBalance: true },
    }),
    prisma.paymentLedger.findFirst({
      where: { branchId: user.branchId, account: 'AYAPAY', entryDate: { lte: end } },
      orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
      select: { runningBalance: true },
    }),
    prisma.paymentLedger.findFirst({
      where: { branchId: user.branchId, account: 'CASH', entryDate: { lte: end } },
      orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
      select: { runningBalance: true },
    }),
    prisma.salePayment.findMany({
      where: {
        paymentDate: { gte: start, lte: end },
        sale: {
          branchId: user.branchId,
          deliveryStatus: { not: DeliveryStatus.CANCELLED_RETURNED },
        },
      },
      select: { method: true, amount: true },
    }),
    prisma.branchStock.findMany({
      where: { branchId: user.branchId },
      select: {
        currentPcs: true,
        avgUnitCost: true,
        variant: {
          select: {
            itemCode: true,
            size: true,
            isActive: true,
            product: { select: { nameEn: true, nameMm: true, isActive: true } },
            color: { select: { code: true } },
          },
        },
      },
    }),
    prisma.sale.count({
      where: {
        branchId: user.branchId,
        channel: 'ONLINE',
        deliveryStatus: { in: [DeliveryStatus.PENDING, DeliveryStatus.SHIPPED] },
      },
    }),
    prisma.sale.aggregate({
      where: {
        branchId: user.branchId,
        balanceDue: { gt: 0 },
        deliveryStatus: { not: DeliveryStatus.CANCELLED_RETURNED },
      },
      _sum: { balanceDue: true },
    }),
    prisma.purchaseOrder.aggregate({
      where: { branchId: user.branchId, balanceDue: { gt: 0 } },
      _count: true,
      _sum: { balanceDue: true },
    }),
    prisma.accountingPeriod.findFirst({
      where: {
        branchId: user.branchId,
        periodType: PeriodType.MONTHLY,
        status: PeriodStatus.LOCKED,
        startDate: monthStart,
        endDate: monthEnd,
      },
      select: { id: true },
    }),
    prisma.auditLog.findMany({
      where: { branchId: user.branchId },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        id: true,
        actorName: true,
        action: true,
        summary: true,
        createdAt: true,
      },
    }),
  ]);

  const exchangeCosts = await resolveExchangeReplacementCosts(
    prisma,
    user.branchId,
    returns,
  );
  const totals = financialTotals(
    sales,
    returns.map((row) => ({
      ...row,
      replacementCost: exchangeCosts.get(row.id) ?? zero(),
    })),
    expenseRows,
  );
  const summary = {
    ...totals,
    kbz: kbzRow?.runningBalance ?? zero(),
    aya: ayaRow?.runningBalance ?? zero(),
    cash: cashRow?.runningBalance ?? zero(),
  };

  const netForRange = (rangeStart: Date, rangeEnd: Date): Prisma.Decimal => {
    const gross = sales
      .filter((sale) => sale.saleDate >= rangeStart && sale.saleDate <= rangeEnd)
      .reduce((total, sale) => total.add(sale.grandTotal.sub(sale.deliveryFee)), zero());
    const topups = returns
      .filter(
        (row) =>
          row.returnDate >= rangeStart &&
          row.returnDate <= rangeEnd &&
          row.returnType === ReturnType.EXCHANGE &&
          row.priceDifference.gt(0),
      )
      .reduce((total, row) => total.add(row.priceDifference), zero());
    const refunded = returns
      .filter((row) => row.returnDate >= rangeStart && row.returnDate <= rangeEnd)
      .reduce((total, row) => total.add(row.refundAmount), zero());
    return gross.add(topups).sub(refunded);
  };

  let trend: Array<{ label: string; value: string }> = [];

  if (period === 'today') {
    trend = [{ label: String(today.getUTCDate()), value: money(netForRange(start, end)) }];
  } else if (period === 'week') {
    trend = Array.from({ length: 7 }, (_, index) => {
      const day = addUtcDays(start, index);
      return {
        label: String(day.getUTCDate()),
        value: money(netForRange(day, day)),
      };
    }).filter((_, index) => addUtcDays(start, index) <= end);
  } else if (period === 'month') {
    trend = Array.from({ length: today.getUTCDate() }, (_, index) => {
      const day = new Date(
        Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), index + 1),
      );
      return {
        label: String(index + 1),
        value: money(netForRange(day, day)),
      };
    });
  } else {
    trend = MONTH_LABELS.map((label, index) => {
      const monthFrom = new Date(Date.UTC(today.getUTCFullYear(), index, 1));
      const monthTo = new Date(Date.UTC(today.getUTCFullYear(), index + 1, 0));
      if (monthFrom > end) return { label, value: '0' };
      return {
        label,
        value: money(
          netForRange(monthFrom, monthTo > end ? end : monthTo),
        ),
      };
    });
  }

  const mixAccounts = ['CASH', 'KBZPAY', 'AYAPAY'] as const;
  const mix = mixAccounts.map((account) => {
    const amount = payments
      .filter((payment) => payment.method === account)
      .reduce((total, payment) => total.add(payment.amount), zero());
    return { account, amount: money(amount) };
  });

  const activeStocks = stocks.filter(
    (row) => row.variant.isActive && row.variant.product.isActive,
  );
  const stockValue = stocks.reduce(
    (total, row) => total.add(row.avgUnitCost.mul(row.currentPcs)),
    zero(),
  );
  const stockPcs = stocks.reduce((total, row) => total + row.currentPcs, 0);

  const walletTotal = summary.kbz.add(summary.aya).add(summary.cash);

  return {
    periodKey: period,
    period: { start: start.toISOString(), end: end.toISOString() },
    kpi: {
      netSales: money(summary.netSales),
      grossSales: money(summary.grossSales),
      refunds: money(summary.refunds),
      grossProfit: money(summary.grossProfit),
      expenses: money(summary.expenses),
      netProfit: money(summary.netProfit),
      invoices: sales.length,
      walkIn: sales.filter((sale) => sale.channel === 'WALK_IN').length,
      online: sales.filter((sale) => sale.channel === 'ONLINE').length,
      walletTotal: money(walletTotal),
      kbz: money(summary.kbz),
      aya: money(summary.aya),
      cash: money(summary.cash),
      stockValue: money(stockValue),
      stockPcs,
      lowAlerts: activeStocks.filter(
        (row) => row.currentPcs > 0 && row.currentPcs <= 2,
      ).length,
      outAlerts: activeStocks.filter((row) => row.currentPcs === 0).length,
    },
    trend,
    mix,
    attention: {
      orders: openOrders,
      receivables: money(receivables._sum.balanceDue),
      payables: payables._count,
      payableDue: money(payables._sum.balanceDue),
      closingLocked: Boolean(monthPeriod),
    },
    lowStock: activeStocks
      .filter((row) => row.currentPcs <= 2)
      .sort(
        (left, right) =>
          left.currentPcs - right.currentPcs ||
          left.variant.itemCode.localeCompare(right.variant.itemCode),
      )
      .slice(0, 6)
      .map((row) => ({
        itemCode: row.variant.itemCode,
        nameEn: row.variant.product.nameEn,
        nameMm: row.variant.product.nameMm,
        colorSize: `${row.variant.color.code} · ${row.variant.size}`,
        pcs: row.currentPcs,
      })),
    recentSales: sales.slice(0, 5).map((sale) => ({
      invoice: sale.invoiceNo,
      date: sale.saleDate.toISOString(),
      total: money(sale.grandTotal),
      status: sale.paymentStatus,
      channel: sale.channel,
      profit: money(sale.netProfit),
    })),
    audit: audit.map((row) => ({
      id: row.id,
      actor: row.actorName,
      action: row.action,
      summary: row.summary,
      date: row.createdAt.toISOString(),
    })),
  };
}
