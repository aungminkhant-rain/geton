import 'server-only';
import {
  DeliveryStatus,
  LedgerSource,
  MovementType,
  PeriodStatus,
  PeriodType,
  Prisma,
  ReturnType,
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
  deliveryFee?: Prisma.Decimal;
  items: Array<{ variantId: string; costSnapshot: Prisma.Decimal; pcs: number }>;
};

export type FinancialReturn = {
  returnType?: ReturnType;
  priceDifference?: Prisma.Decimal;
  refundAmount: Prisma.Decimal;
  replacementCost?: Prisma.Decimal;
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
 * reports.
 * - Excludes pass-through delivery fees from merchandise revenue so courier
 *   fees do not inflate product profit (consistent with `Sale.netProfit`).
 * - Reverses returned-item COGS on refunds/exchanges and accounts for
 *   exchange top-ups and replacement COGS.
 * - Operating expenses exclude Owner Drawings (`isOwnerDrawing = true`).
 */
export function financialTotals(
  sales: readonly FinancialSale[],
  returns: readonly FinancialReturn[],
  expenses: readonly FinancialExpense[],
): FinancialTotals {
  let grossSales = sales.reduce(
    (sum, row) => sum.add(row.grandTotal.sub(row.deliveryFee ?? zero())),
    zero(),
  );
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
  let replacementCost = zero();
  for (const row of returns) {
    if (
      row.returnType === ReturnType.EXCHANGE &&
      row.priceDifference &&
      row.priceDifference.gt(0)
    ) {
      grossSales = grossSales.add(row.priceDifference);
    }
    if (row.replacementCost && row.replacementCost.gt(0)) {
      replacementCost = replacementCost.add(row.replacementCost);
    }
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
  cogs = cogs.sub(returnedCost).add(replacementCost);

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
 * Resolves replacement COGS for EXCHANGE returns from `EXCHANGE_OUT` stock
 * movements (falling back to current branch stock avg cost for legacy rows).
 */
export async function resolveExchangeReplacementCosts(
  db: DbClient,
  branchId: string,
  returns: ReadonlyArray<{
    id: string;
    returnType: ReturnType;
    replacementVariantId: string | null;
    replacementPcs: number | null;
  }>,
): Promise<Map<string, Prisma.Decimal>> {
  const exchanges = returns.filter((row) => row.returnType === ReturnType.EXCHANGE);
  const result = new Map<string, Prisma.Decimal>();
  if (exchanges.length === 0) return result;

  const exchangeIds = exchanges.map((row) => row.id);
  const movements = await db.stockMovement.findMany({
    where: {
      branchId,
      movementType: MovementType.EXCHANGE_OUT,
      referenceId: { in: exchangeIds },
    },
    select: { referenceId: true, qtyChange: true, unitCost: true },
  });

  for (const movement of movements) {
    if (!movement.referenceId) continue;
    const cost = movement.unitCost.mul(Math.abs(movement.qtyChange));
    result.set(
      movement.referenceId,
      (result.get(movement.referenceId) ?? zero()).add(cost),
    );
  }

  // Fallback for legacy exchange rows created before movements linked to saleReturn.id.
  const missingVariantIds = Array.from(
    new Set(
      exchanges
        .filter((row) => !result.has(row.id) && row.replacementVariantId)
        .map((row) => row.replacementVariantId!),
    ),
  );
  if (missingVariantIds.length > 0) {
    const stocks = await db.branchStock.findMany({
      where: { branchId, variantId: { in: missingVariantIds } },
      select: { variantId: true, avgUnitCost: true },
    });
    const avgByVariant = new Map(
      stocks.map((stock) => [stock.variantId, stock.avgUnitCost]),
    );
    for (const row of exchanges) {
      if (result.has(row.id) || !row.replacementVariantId || !row.replacementPcs) {
        continue;
      }
      const avg = avgByVariant.get(row.replacementVariantId);
      if (avg) {
        result.set(row.id, avg.mul(row.replacementPcs));
      }
    }
  }

  return result;
}

/**
 * Calculates a Decimal-safe closing snapshot for an arbitrary date range.
 * Only `EXPENSE` ledger outflows whose category is not marked as Owner Drawing
 * count as operating expenses. Transfers and supplier payments are excluded.
 */
export async function calculateClosingSummary(
  db: DbClient,
  branchId: string,
  start: Date,
  end: Date,
  options?: { sequential?: boolean },
): Promise<ClosingSummary> {
  const fetchSales = () =>
    db.sale.findMany({
      where: {
        branchId,
        saleDate: { gte: start, lte: end },
        deliveryStatus: { not: DeliveryStatus.CANCELLED_RETURNED },
      },
      select: {
        grandTotal: true,
        deliveryFee: true,
        items: { select: { variantId: true, costSnapshot: true, pcs: true } },
      },
    });

  const fetchReturns = () =>
    db.saleReturn.findMany({
      where: {
        branchId,
        returnDate: { gte: start, lte: end },
        originalSale: {
          deliveryStatus: { not: DeliveryStatus.CANCELLED_RETURNED },
        },
      },
      select: {
        id: true,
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
    });

  const fetchStocks = () =>
    db.branchStock.findMany({
      where: { branchId },
      select: { currentPcs: true, avgUnitCost: true },
    });

  const fetchExpenses = () =>
    db.paymentLedger.findMany({
      where: {
        branchId,
        entryDate: { gte: start, lte: end },
        sourceType: LedgerSource.EXPENSE,
        OR: [
          { expenseCategoryId: null },
          { expenseCategory: { isOwnerDrawing: false } },
        ],
      },
      select: { outAmount: true },
    });

  const fetchAccount = (account: 'KBZPAY' | 'AYAPAY' | 'CASH') =>
    db.paymentLedger.findFirst({
      where: { branchId, account, entryDate: { lte: end } },
      orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
      select: { runningBalance: true },
    });

  const fetchReceivables = () =>
    db.sale.aggregate({
      where: {
        branchId,
        saleDate: { gte: start, lte: end },
        balanceDue: { gt: 0 },
        deliveryStatus: { not: DeliveryStatus.CANCELLED_RETURNED },
      },
      _count: true,
      _sum: { balanceDue: true },
    });

  const fetchPayables = () =>
    db.purchaseOrder.aggregate({
      where: {
        branchId,
        poDate: { gte: start, lte: end },
        balanceDue: { gt: 0 },
      },
      _count: true,
      _sum: { balanceDue: true },
    });

  const fetchPrevious = () =>
    db.accountingPeriod.findFirst({
      where: {
        branchId,
        periodType: PeriodType.MONTHLY,
        status: PeriodStatus.LOCKED,
        endDate: { lt: start },
      },
      orderBy: { endDate: 'desc' },
      select: { closingStockValue: true },
    });

  const [
    sales,
    returns,
    stocks,
    expenseRows,
    kbz,
    aya,
    cash,
    receivables,
    payables,
    previous,
  ] = options?.sequential
    ? [
        // Interactive Prisma transactions share a single connection.
        await fetchSales(),
        await fetchReturns(),
        await fetchStocks(),
        await fetchExpenses(),
        await fetchAccount('KBZPAY'),
        await fetchAccount('AYAPAY'),
        await fetchAccount('CASH'),
        await fetchReceivables(),
        await fetchPayables(),
        await fetchPrevious(),
      ]
    : await Promise.all([
        fetchSales(),
        fetchReturns(),
        fetchStocks(),
        fetchExpenses(),
        fetchAccount('KBZPAY'),
        fetchAccount('AYAPAY'),
        fetchAccount('CASH'),
        fetchReceivables(),
        fetchPayables(),
        fetchPrevious(),
      ]);

  const exchangeCosts = await resolveExchangeReplacementCosts(
    db,
    branchId,
    returns,
  );

  const closingStock = stocks.reduce(
    (sum, row) => sum.add(stockValuation(row.currentPcs, row.avgUnitCost)),
    zero(),
  );

  const totals = financialTotals(
    sales,
    returns.map((row) => ({
      ...row,
      replacementCost: exchangeCosts.get(row.id) ?? zero(),
    })),
    expenseRows,
  );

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
