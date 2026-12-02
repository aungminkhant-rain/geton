import 'server-only';
import {
  DeliveryStatus,
  LedgerSource,
  PeriodStatus,
  PeriodType,
  Prisma,
  type PrismaClient,
} from '@prisma/client';
import { stockValuation } from '@/lib/accounting';

/** A Prisma client or an interactive transaction client. */
export type DbClient = PrismaClient | Prisma.TransactionClient;

export type PeriodBounds = { start: Date; end: Date };

export function periodBounds(year: number, month: number): PeriodBounds {
  return {
    start: new Date(Date.UTC(year, month - 1, 1)),
    end: new Date(Date.UTC(year, month, 0)),
  };
}

export function yearBounds(year: number): PeriodBounds {
  return {
    start: new Date(Date.UTC(year, 0, 1)),
    end: new Date(Date.UTC(year, 11, 31)),
  };
}

export function zero(): Prisma.Decimal {
  return new Prisma.Decimal(0);
}

export function money(value: Prisma.Decimal | null | undefined): string {
  return (value ?? zero()).toString();
}

export type ClosingSummary = {
  openingStock: Prisma.Decimal;
  closingStock: Prisma.Decimal;
  grossSales: Prisma.Decimal;
  refunds: Prisma.Decimal;
  netSales: Prisma.Decimal;
  cogs: Prisma.Decimal;
  grossProfit: Prisma.Decimal;
  expenses: Prisma.Decimal;
  netProfit: Prisma.Decimal;
  kbz: Prisma.Decimal;
  aya: Prisma.Decimal;
  cash: Prisma.Decimal;
  openReceivableCount: number;
  openReceivables: Prisma.Decimal;
  openPayableCount: number;
  openPayables: Prisma.Decimal;
};

export type ReturnedItem = { variantId: string; pcs: number };

export function parseReturnedItems(row: {
  returnItems: Prisma.JsonValue | null;
  returnedVariantId: string;
  returnedPcs: number;
}): ReturnedItem[] {
  if (Array.isArray(row.returnItems)) {
    const parsed: ReturnedItem[] = [];
    for (const entry of row.returnItems) {
      if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) continue;
      const record = entry as Record<string, unknown>;
      const variantId = record.variantId;
      const pcs = record.pcs;
      if (typeof variantId === 'string' && typeof pcs === 'number' && pcs > 0) {
        parsed.push({ variantId, pcs });
      }
    }
    if (parsed.length > 0) return parsed;
  }
  return [{ variantId: row.returnedVariantId, pcs: row.returnedPcs }];
}

export type FinancialSale = {
  grandTotal: Prisma.Decimal;
  items: Array<{ variantId: string; costSnapshot: Prisma.Decimal; pcs: number }>;
};

export type FinancialReturn = {
  refundAmount: Prisma.Decimal;
  returnItems: Prisma.JsonValue | null;
  returnedVariantId: string;
  returnedPcs: number;
  originalSale: {
    items: Array<{ variantId: string; costSnapshot: Prisma.Decimal }>;
  };
};

export type FinancialExpense = { outAmount: Prisma.Decimal };

export type FinancialTotals = {
  grossSales: Prisma.Decimal;
  refunds: Prisma.Decimal;
  netSales: Prisma.Decimal;
  cogs: Prisma.Decimal;
  grossProfit: Prisma.Decimal;
  expenses: Prisma.Decimal;
  netProfit: Prisma.Decimal;
};

/**
 * Reusable Decimal-safe profit calculation shared by period closing and
 * reports. Returns reverse the cost of the exact items returned so profit is
 * not understated; net COGS may legitimately become negative when a return
 * reverses cost from an earlier period.
 */
export function financialTotals(
  sales: readonly FinancialSale[],
  returns: readonly FinancialReturn[],
  expenses: readonly FinancialExpense[],
): FinancialTotals {
  const grossSales = sales.reduce((sum, row) => sum.add(row.grandTotal), zero());
  const refunds = returns.reduce((sum, row) => sum.add(row.refundAmount), zero());

  let cogs = sales.reduce(
    (saleSum, sale) =>
      saleSum.add(
        sale.items.reduce(
          (itemSum, item) => itemSum.add(item.costSnapshot.mul(item.pcs)),
          zero(),
        ),
      ),
    zero(),
  );

  let returnedCost = zero();
  for (const row of returns) {
    const costByVariant = new Map<string, Prisma.Decimal>();
    for (const item of row.originalSale.items) {
      if (!costByVariant.has(item.variantId)) {
        costByVariant.set(item.variantId, item.costSnapshot);
      }
    }
    for (const item of parseReturnedItems(row)) {
      const unitCost = costByVariant.get(item.variantId);
      if (unitCost) returnedCost = returnedCost.add(unitCost.mul(item.pcs));
    }
  }
  cogs = cogs.sub(returnedCost);

  const expenseTotal = expenses.reduce((sum, row) => sum.add(row.outAmount), zero());
  const netSales = grossSales.sub(refunds);
  const grossProfit = netSales.sub(cogs);
  const netProfit = grossProfit.sub(expenseTotal);

  return {
    grossSales,
    refunds,
    netSales,
    cogs,
    grossProfit,
    expenses: expenseTotal,
    netProfit,
  };
}

/**
 * Calculates a Decimal-safe closing snapshot for an arbitrary date range.
 * Only `EXPENSE` ledger outflows count as operating expenses. Transfers and
 * supplier payments are intentionally excluded.
 */
export async function calculateClosingSummary(
  db: DbClient,
  branchId: string,
  start: Date,
  end: Date,
): Promise<ClosingSummary> {
  const sales = await db.sale.findMany({
    where: {
      branchId,
      saleDate: { gte: start, lte: end },
      deliveryStatus: { not: DeliveryStatus.CANCELLED_RETURNED },
    },
    include: { items: true },
  });

  const returns = await db.saleReturn.findMany({
    where: { branchId, returnDate: { gte: start, lte: end } },
    select: {
      refundAmount: true,
      returnItems: true,
      returnedVariantId: true,
      returnedPcs: true,
      originalSale: {
        select: { items: { select: { variantId: true, costSnapshot: true } } },
      },
    },
  });

  // Sequential queries keep the helper safe inside Prisma interactive transactions.
  const stocks = await db.branchStock.findMany({
    where: { branchId },
    select: { currentPcs: true, avgUnitCost: true },
  });
  const expenseRows = await db.paymentLedger.findMany({
    where: {
      branchId,
      entryDate: { gte: start, lte: end },
      sourceType: LedgerSource.EXPENSE,
    },
    select: { outAmount: true },
  });
  const kbz = await db.paymentLedger.findFirst({
    where: { branchId, account: 'KBZPAY', entryDate: { lte: end } },
    orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }],
    select: { runningBalance: true },
  });
  const aya = await db.paymentLedger.findFirst({
    where: { branchId, account: 'AYAPAY', entryDate: { lte: end } },
    orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }],
    select: { runningBalance: true },
  });
  const cash = await db.paymentLedger.findFirst({
    where: { branchId, account: 'CASH', entryDate: { lte: end } },
    orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }],
    select: { runningBalance: true },
  });
  const receivables = await db.sale.aggregate({
    where: {
      branchId,
      saleDate: { gte: start, lte: end },
      balanceDue: { gt: 0 },
      deliveryStatus: { not: DeliveryStatus.CANCELLED_RETURNED },
    },
    _count: true,
    _sum: { balanceDue: true },
  });
  const payables = await db.purchaseOrder.aggregate({
    where: {
      branchId,
      poDate: { gte: start, lte: end },
      balanceDue: { gt: 0 },
    },
    _count: true,
    _sum: { balanceDue: true },
  });
  const previous = await db.accountingPeriod.findFirst({
    where: {
      branchId,
      periodType: PeriodType.MONTHLY,
      status: PeriodStatus.LOCKED,
      endDate: { lt: start },
    },
    orderBy: { endDate: 'desc' },
    select: { closingStockValue: true },
  });

  const closingStock = stocks.reduce(
    (sum, row) => sum.add(stockValuation(row.currentPcs, row.avgUnitCost)),
    zero(),
  );

  const totals = financialTotals(sales, returns, expenseRows);

  return {
    openingStock: previous?.closingStockValue ?? zero(),
    closingStock,
    grossSales: totals.grossSales,
    refunds: totals.refunds,
    netSales: totals.netSales,
    cogs: totals.cogs,
    grossProfit: totals.grossProfit,
    expenses: totals.expenses,
    netProfit: totals.netProfit,
    kbz: kbz?.runningBalance ?? zero(),
    aya: aya?.runningBalance ?? zero(),
    cash: cash?.runningBalance ?? zero(),
    openReceivableCount: receivables._count,
    openReceivables: receivables._sum.balanceDue ?? zero(),
    openPayableCount: payables._count,
    openPayables: payables._sum.balanceDue ?? zero(),
  };
}
