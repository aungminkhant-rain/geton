import 'server-only';
import {
  DeliveryStatus,
  LedgerSource,
  MovementType,
  PeriodStatus,
  PeriodType,
  Prisma,
} from '@prisma/client';
import { assertOwner, requireOwner } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  financialTotals,
  money,
  periodBounds,
  parseReturnedItems,
  resolveExchangeReplacementCosts,
  yearBounds,
  zero,
} from '@/lib/closing';
import { getStoreTodayUtc } from '@/lib/ledger';

export type ReportMode = 'year' | 'month' | 'custom';
export type ReportChannel = 'ALL' | 'WALK_IN' | 'ONLINE';

export type ReportsQuery = {
  year: number;
  mode: ReportMode;
  start?: string;
  end?: string;
  category: string;
  channel: ReportChannel;
};

export type MonthlyReportRow = {
  month: number;
  label: string;
  invoices: number;
  pcs: number;
  grossSales: string;
  refunds: string;
  netSales: string;
  cogs: string;
  grossProfit: string;
  expenses: string;
  netProfit: string;
  margin: string;
  locked: boolean;
};

export type ReportProduct = {
  productId: string;
  nameEn: string;
  nameMm: string;
  categoryCode: string;
  categoryNameEn: string;
  categoryNameMm: string;
  pcs: number;
  netRevenue: string;
  cogs: string;
  grossProfit: string;
  margin: string;
};

export type ReportCategory = {
  code: string;
  nameEn: string;
  nameMm: string;
  pcs: number;
  netRevenue: string;
  grossProfit: string;
};

export type SizeDemandRow = { size: string; pcs: number };
export type ColorDemandRow = {
  code: string;
  nameEn: string;
  nameMm: string;
  pcs: number;
  netRevenue: string;
};
export type CategoryDemand = {
  code: string;
  nameEn: string;
  nameMm: string;
  sizes: SizeDemandRow[];
  colors: ColorDemandRow[];
};

export type SlowStockRow = {
  variantId: string;
  itemCode: string;
  nameEn: string;
  nameMm: string;
  categoryCode: string;
  categoryNameEn: string;
  categoryNameMm: string;
  colorCode: string;
  colorNameEn: string;
  colorNameMm: string;
  size: string;
  pcs: number;
  unitCost: string;
  stockValue: string;
  lastSold: string | null;
  daysIdle: number | null;
};

export type ReportsData = {
  year: number;
  mode: ReportMode;
  range: { start: string; end: string };
  filters: { category: string; channel: ReportChannel };
  branch: { name: string; address: string; phone: string };
  categories: Array<{ code: string; nameEn: string; nameMm: string }>;
  months: MonthlyReportRow[];
  annual: {
    invoices: number;
    pcs: number;
    grossSales: string;
    refunds: string;
    netSales: string;
    cogs: string;
    grossProfit: string;
    grossMargin: string;
    expenses: string;
    netProfit: string;
    netMargin: string;
  };
  trend: Array<{
    month: number;
    label: string;
    netSales: string;
    netProfit: string;
  }>;
  paymentMix: Array<{
    account: 'CASH' | 'KBZPAY' | 'AYAPAY';
    amount: string;
    share: string;
  }>;
  channelSplit: Array<{
    channel: 'WALK_IN' | 'ONLINE';
    invoices: number;
    revenue: string;
    share: string;
  }>;
  products: ReportProduct[];
  categoryPerformance: ReportCategory[];
  demand: CategoryDemand[];
  slowStock: SlowStockRow[];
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

const CATEGORY_ORDER = [
  'PNT',
  'COT',
  'KCT',
  'OUT',
  'SHT',
  'SPT',
  'VST',
  'SHO',
  'ACC',
];

const SIZE_ORDER = ['S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', 'FS'];

function parseDateOnly(value: string | undefined, fallback: Date): Date {
  if (!value) return fallback;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return fallback;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return fallback;
  }
  return new Date(Date.UTC(year, month - 1, day));
}

export function resolveReportRange(query: ReportsQuery): {
  start: Date;
  end: Date;
} {
  const fallback = yearBounds(query.year);
  if (query.mode === 'month') {
    const today = getStoreTodayUtc();
    return periodBounds(today.getUTCFullYear(), today.getUTCMonth() + 1);
  }
  if (query.mode === 'custom') {
    const start = parseDateOnly(query.start, fallback.start);
    const end = parseDateOnly(query.end, fallback.end);
    return start <= end ? { start, end } : { start: end, end: start };
  }
  return fallback;
}

function percent(numerator: Prisma.Decimal, denominator: Prisma.Decimal): string {
  if (denominator.isZero()) return '0.0';
  return numerator.div(denominator).mul(100).toFixed(1);
}

function shareOf(value: Prisma.Decimal, total: Prisma.Decimal): string {
  if (total.isZero()) return '0.0';
  return value.div(total).mul(100).toFixed(1);
}

function compareSizes(left: string, right: string): number {
  const leftNumber = Number(left);
  const rightNumber = Number(right);
  const leftNumeric = Number.isFinite(leftNumber) && left.trim() !== '';
  const rightNumeric = Number.isFinite(rightNumber) && right.trim() !== '';
  if (leftNumeric && rightNumeric) return leftNumber - rightNumber;
  if (leftNumeric) return -1;
  if (rightNumeric) return 1;
  const leftIndex = SIZE_ORDER.indexOf(left.toUpperCase());
  const rightIndex = SIZE_ORDER.indexOf(right.toUpperCase());
  if (leftIndex !== -1 && rightIndex !== -1) return leftIndex - rightIndex;
  if (leftIndex !== -1) return -1;
  if (rightIndex !== -1) return 1;
  return left.localeCompare(right);
}

function sortCategories<T extends { code: string }>(rows: T[]): T[] {
  return [...rows].sort(
    (left, right) =>
      CATEGORY_ORDER.indexOf(left.code) - CATEGORY_ORDER.indexOf(right.code) ||
      left.code.localeCompare(right.code),
  );
}

function categorySizeDefaults(value: Prisma.JsonValue): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((size): size is string => typeof size === 'string');
}

type ProductAggregate = {
  productId: string;
  nameEn: string;
  nameMm: string;
  categoryCode: string;
  categoryNameEn: string;
  categoryNameMm: string;
  pcs: number;
  revenue: Prisma.Decimal;
  cogs: Prisma.Decimal;
};

type DemandAggregate = {
  code: string;
  nameEn: string;
  nameMm: string;
  sizes: Map<string, number>;
  colors: Map<
    string,
    { code: string; nameEn: string; nameMm: string; pcs: number; revenue: Prisma.Decimal }
  >;
};

function emptyProduct(product: {
  id: string;
  nameEn: string;
  nameMm: string;
  category: { code: string; nameEn: string; nameMm: string };
}): ProductAggregate {
  return {
    productId: product.id,
    nameEn: product.nameEn,
    nameMm: product.nameMm,
    categoryCode: product.category.code,
    categoryNameEn: product.category.nameEn,
    categoryNameMm: product.category.nameMm,
    pcs: 0,
    revenue: zero(),
    cogs: zero(),
  };
}

export async function getReportsData(query: ReportsQuery): Promise<ReportsData> {
  const user = await requireOwner();
  assertOwner(user);

  const range = resolveReportRange(query);
  const yearRange = yearBounds(query.year);
  const fetchStart = range.start < yearRange.start ? range.start : yearRange.start;
  const fetchEnd = range.end > yearRange.end ? range.end : yearRange.end;
  const categoryFilter =
    query.category && query.category !== 'ALL' ? query.category : null;
  const channelWhere =
    query.channel === 'ALL' ? {} : { channel: query.channel };

  const [
    categories,
    sales,
    returns,
    expenseRows,
    lockedPeriods,
    payments,
    stocks,
    lastSales,
  ] = await Promise.all([
    prisma.category.findMany({ orderBy: { code: 'asc' } }),
    prisma.sale.findMany({
      where: {
        branchId: user.branchId,
        saleDate: { gte: fetchStart, lte: fetchEnd },
        deliveryStatus: { not: DeliveryStatus.CANCELLED_RETURNED },
        ...channelWhere,
      },
      include: {
        items: {
          include: {
            variant: {
              include: {
                product: { include: { category: true } },
                color: true,
              },
            },
          },
        },
      },
      orderBy: [{ saleDate: 'asc' }, { createdAt: 'asc' }],
    }),
    prisma.saleReturn.findMany({
      where: {
        branchId: user.branchId,
        returnDate: { gte: fetchStart, lte: fetchEnd },
        originalSale: {
          deliveryStatus: { not: DeliveryStatus.CANCELLED_RETURNED },
        },
      },
      include: {
        returnedVariant: {
          include: {
            product: { include: { category: true } },
            color: true,
          },
        },
        originalSale: {
          select: {
            channel: true,
            items: {
              include: {
                variant: {
                  include: {
                    product: { include: { category: true } },
                    color: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { returnDate: 'asc' },
    }),
    prisma.paymentLedger.findMany({
      where: {
        branchId: user.branchId,
        entryDate: { gte: fetchStart, lte: fetchEnd },
        sourceType: LedgerSource.EXPENSE,
        OR: [
          { expenseCategoryId: null },
          { expenseCategory: { isOwnerDrawing: false } },
        ],
      },
      select: { entryDate: true, outAmount: true },
    }),
    prisma.accountingPeriod.findMany({
      where: {
        branchId: user.branchId,
        periodType: PeriodType.MONTHLY,
        status: PeriodStatus.LOCKED,
        startDate: { gte: yearRange.start },
        endDate: { lte: yearRange.end },
      },
      select: { startDate: true },
    }),
    prisma.salePayment.findMany({
      where: {
        paymentDate: { gte: yearRange.start, lte: yearRange.end },
        sale: {
          branchId: user.branchId,
          deliveryStatus: { not: DeliveryStatus.CANCELLED_RETURNED },
          ...channelWhere,
        },
      },
      select: { method: true, amount: true },
    }),
    prisma.branchStock.findMany({
      where: {
        branchId: user.branchId,
        currentPcs: { gt: 0 },
        variant: { isActive: true, product: { isActive: true } },
      },
      include: {
        variant: {
          include: {
            product: { include: { category: true } },
            color: true,
          },
        },
      },
    }),
    prisma.stockMovement.groupBy({
      by: ['variantId'],
      where: { branchId: user.branchId, movementType: MovementType.SALE },
      _max: { createdAt: true },
    }),
  ]);

  const matchesCategory = (sale: (typeof sales)[number]): boolean =>
    !categoryFilter ||
    sale.items.some(
      (item) => item.variant.product.category.code === categoryFilter,
    );

  const matchesReturnCategory = (row: (typeof returns)[number]): boolean =>
    !categoryFilter ||
    row.originalSale.items.some(
      (item) => item.variant.product.category.code === categoryFilter,
    ) ||
    row.returnedVariant.product.category.code === categoryFilter;

  const matchesReturnChannel = (row: (typeof returns)[number]): boolean =>
    query.channel === 'ALL' || row.originalSale.channel === query.channel;

  const filteredSales = sales.filter(matchesCategory);
  const filteredReturns = returns.filter(
    (row) => matchesReturnCategory(row) && matchesReturnChannel(row),
  );
  const exchangeCosts = await resolveExchangeReplacementCosts(
    prisma,
    user.branchId,
    filteredReturns,
  );
  const financialReturns = filteredReturns.map((row) => ({
    ...row,
    replacementCost: exchangeCosts.get(row.id) ?? zero(),
  }));

  const lockedMonths = new Set(
    lockedPeriods.map((row) => row.startDate.getUTCMonth() + 1),
  );

  const months: MonthlyReportRow[] = [];
  for (let month = 1; month <= 12; month += 1) {
    const { start, end } = periodBounds(query.year, month);
    const monthSales = filteredSales.filter(
      (sale) => sale.saleDate >= start && sale.saleDate <= end,
    );
    const monthReturns = financialReturns.filter(
      (row) => row.returnDate >= start && row.returnDate <= end,
    );
    const monthExpenses = expenseRows.filter(
      (row) => row.entryDate >= start && row.entryDate <= end,
    );
    const totals = financialTotals(monthSales, monthReturns, monthExpenses);
    months.push({
      month,
      label: MONTH_LABELS[month - 1],
      invoices: monthSales.length,
      pcs: monthSales.reduce(
        (sum, sale) =>
          sum + sale.items.reduce((itemSum, item) => itemSum + item.pcs, 0),
        0,
      ),
      grossSales: money(totals.grossSales),
      refunds: money(totals.refunds),
      netSales: money(totals.netSales),
      cogs: money(totals.cogs),
      grossProfit: money(totals.grossProfit),
      expenses: money(totals.expenses),
      netProfit: money(totals.netProfit),
      margin: percent(totals.grossProfit, totals.netSales),
      locked: lockedMonths.has(month),
    });
  }

  const annualTotals = financialTotals(
    filteredSales.filter(
      (sale) =>
        sale.saleDate >= yearRange.start && sale.saleDate <= yearRange.end,
    ),
    financialReturns.filter(
      (row) =>
        row.returnDate >= yearRange.start && row.returnDate <= yearRange.end,
    ),
    expenseRows.filter(
      (row) =>
        row.entryDate >= yearRange.start && row.entryDate <= yearRange.end,
    ),
  );

  const annualInvoices = filteredSales.filter(
    (sale) =>
      sale.saleDate >= yearRange.start && sale.saleDate <= yearRange.end,
  ).length;
  const annualPcs = filteredSales
    .filter(
      (sale) =>
        sale.saleDate >= yearRange.start && sale.saleDate <= yearRange.end,
    )
    .reduce(
      (sum, sale) =>
        sum + sale.items.reduce((itemSum, item) => itemSum + item.pcs, 0),
      0,
    );

  const paymentMixAccounts = ['CASH', 'KBZPAY', 'AYAPAY'] as const;
  const paymentTotals = paymentMixAccounts.map((account) => {
    const amount = payments
      .filter((payment) => payment.method === account)
      .reduce((sum, payment) => sum.add(payment.amount), zero());
    return { account, amount };
  });
  const paymentTotal = paymentTotals.reduce(
    (sum, row) => sum.add(row.amount),
    zero(),
  );

  // The annual tab always reports Jan–Dec of the selected year, so the
  // channel split must use the year window rather than the resolved range.
  const annualSales = filteredSales.filter(
    (sale) =>
      sale.saleDate >= yearRange.start && sale.saleDate <= yearRange.end,
  );
  const channelTotals = (['WALK_IN', 'ONLINE'] as const).map((channel) => {
    const rows = annualSales.filter((sale) => sale.channel === channel);
    return {
      channel,
      invoices: rows.length,
      revenue: rows.reduce((sum, sale) => sum.add(sale.grandTotal), zero()),
    };
  });
  const channelRevenue = channelTotals.reduce(
    (sum, row) => sum.add(row.revenue),
    zero(),
  );

  const productMap = new Map<string, ProductAggregate>();
  const demandMap = new Map<string, DemandAggregate>();

  const ensureDemand = (category: {
    code: string;
    nameEn: string;
    nameMm: string;
  }): DemandAggregate => {
    const existing = demandMap.get(category.code);
    if (existing) return existing;
    const created: DemandAggregate = {
      code: category.code,
      nameEn: category.nameEn,
      nameMm: category.nameMm,
      sizes: new Map<string, number>(),
      colors: new Map(),
    };
    demandMap.set(category.code, created);
    return created;
  };

  for (const category of categories) {
    const demand = ensureDemand(category);
    for (const size of categorySizeDefaults(category.defaultSizes)) {
      if (!demand.sizes.has(size)) demand.sizes.set(size, 0);
    }
  }

  const rangeSales = filteredSales.filter(
    (sale) => sale.saleDate >= range.start && sale.saleDate <= range.end,
  );

  for (const sale of rangeSales) {
    for (const item of sale.items) {
      const category = item.variant.product.category;
      if (categoryFilter && category.code !== categoryFilter) continue;

      const product = item.variant.product;
      const aggregate =
        productMap.get(product.id) ?? emptyProduct(product);
      aggregate.pcs += item.pcs;
      aggregate.revenue = aggregate.revenue.add(item.lineTotal);
      aggregate.cogs = aggregate.cogs.add(
        item.costSnapshot.mul(item.pcs),
      );
      productMap.set(product.id, aggregate);

      const demand = ensureDemand(category);
      const size = item.variant.size;
      demand.sizes.set(size, (demand.sizes.get(size) ?? 0) + item.pcs);
      const color = item.variant.color;
      const colorAggregate = demand.colors.get(color.id) ?? {
        code: color.code,
        nameEn: color.nameEn,
        nameMm: color.nameMm,
        pcs: 0,
        revenue: zero(),
      };
      colorAggregate.pcs += item.pcs;
      colorAggregate.revenue = colorAggregate.revenue.add(item.lineTotal);
      demand.colors.set(color.id, colorAggregate);
    }
  }

  const rangeReturns = filteredReturns.filter(
    (row) => row.returnDate >= range.start && row.returnDate <= range.end,
  );

  for (const row of rangeReturns) {
    const originalByVariant = new Map<
      string,
      {
        actualUnitPrice: Prisma.Decimal;
        costSnapshot: Prisma.Decimal;
        product: (typeof row.originalSale.items)[number]['variant']['product'];
        color: (typeof row.originalSale.items)[number]['variant']['color'];
        size: string;
      }
    >();
    for (const item of row.originalSale.items) {
      originalByVariant.set(item.variantId, {
        actualUnitPrice: item.actualUnitPrice,
        costSnapshot: item.costSnapshot,
        product: item.variant.product,
        color: item.variant.color,
        size: item.variant.size,
      });
    }

    for (const returned of parseReturnedItems(row)) {
      const original = originalByVariant.get(returned.variantId);
      if (!original) continue;
      const category = original.product.category;
      if (categoryFilter && category.code !== categoryFilter) continue;

      const aggregate =
        productMap.get(original.product.id) ?? emptyProduct(original.product);
      aggregate.pcs -= returned.pcs;
      const revenue = original.actualUnitPrice.mul(returned.pcs);
      aggregate.revenue = aggregate.revenue.sub(revenue);
      aggregate.cogs = aggregate.cogs.sub(
        original.costSnapshot.mul(returned.pcs),
      );
      productMap.set(original.product.id, aggregate);

      const demand = ensureDemand(category);
      demand.sizes.set(
        original.size,
        (demand.sizes.get(original.size) ?? 0) - returned.pcs,
      );
      const color = original.color;
      const colorAggregate = demand.colors.get(color.id) ?? {
        code: color.code,
        nameEn: color.nameEn,
        nameMm: color.nameMm,
        pcs: 0,
        revenue: zero(),
      };
      colorAggregate.pcs -= returned.pcs;
      colorAggregate.revenue = colorAggregate.revenue.sub(revenue);
      demand.colors.set(color.id, colorAggregate);
    }
  }

  const products: ReportProduct[] = Array.from(productMap.values())
    .map((aggregate) => {
      const grossProfit = aggregate.revenue.sub(aggregate.cogs);
      return {
        productId: aggregate.productId,
        nameEn: aggregate.nameEn,
        nameMm: aggregate.nameMm,
        categoryCode: aggregate.categoryCode,
        categoryNameEn: aggregate.categoryNameEn,
        categoryNameMm: aggregate.categoryNameMm,
        pcs: aggregate.pcs,
        netRevenue: money(aggregate.revenue),
        cogs: money(aggregate.cogs),
        grossProfit: money(grossProfit),
        margin: percent(grossProfit, aggregate.revenue),
      };
    })
    .sort(
      (left, right) =>
        right.pcs - left.pcs || left.nameEn.localeCompare(right.nameEn),
    );

  const categoryMap = new Map<
    string,
    {
      code: string;
      nameEn: string;
      nameMm: string;
      pcs: number;
      netRevenue: Prisma.Decimal;
      grossProfit: Prisma.Decimal;
    }
  >();
  for (const category of categories) {
    categoryMap.set(category.code, {
      code: category.code,
      nameEn: category.nameEn,
      nameMm: category.nameMm,
      pcs: 0,
      netRevenue: zero(),
      grossProfit: zero(),
    });
  }
  for (const product of productMap.values()) {
    const category = categoryMap.get(product.categoryCode);
    if (!category) continue;
    category.pcs += product.pcs;
    category.netRevenue = category.netRevenue.add(product.revenue);
    category.grossProfit = category.grossProfit.add(
      product.revenue.sub(product.cogs),
    );
  }

  const categoryPerformance: ReportCategory[] = sortCategories(
    Array.from(categoryMap.values()),
  ).map((category) => ({
    code: category.code,
    nameEn: category.nameEn,
    nameMm: category.nameMm,
    pcs: category.pcs,
    netRevenue: money(category.netRevenue),
    grossProfit: money(category.grossProfit),
  }));

  const demand: CategoryDemand[] = sortCategories(
    Array.from(demandMap.values()),
  ).map((category) => ({
    code: category.code,
    nameEn: category.nameEn,
    nameMm: category.nameMm,
    sizes: Array.from(category.sizes.entries())
      .sort((left, right) => compareSizes(left[0], right[0]))
      .map(([size, pcs]) => ({ size, pcs })),
    colors: Array.from(category.colors.values())
      .filter((color) => color.pcs !== 0)
      .sort(
        (left, right) =>
          right.pcs - left.pcs || left.code.localeCompare(right.code),
      )
      .map((color) => ({
        code: color.code,
        nameEn: color.nameEn,
        nameMm: color.nameMm,
        pcs: color.pcs,
        netRevenue: money(color.revenue),
      })),
  }));

  const lastSaleByVariant = new Map<string, Date>();
  for (const row of lastSales) {
    if (row._max.createdAt) {
      lastSaleByVariant.set(row.variantId, row._max.createdAt);
    }
  }

  const now = Date.now();
  const slowStock: SlowStockRow[] = stocks
    .filter(
      (stock) =>
        !categoryFilter ||
        stock.variant.product.category.code === categoryFilter,
    )
    .map((stock) => {
      const lastSold = lastSaleByVariant.get(stock.variantId) ?? null;
      return {
        variantId: stock.variantId,
        itemCode: stock.variant.itemCode,
        nameEn: stock.variant.product.nameEn,
        nameMm: stock.variant.product.nameMm,
        categoryCode: stock.variant.product.category.code,
        categoryNameEn: stock.variant.product.category.nameEn,
        categoryNameMm: stock.variant.product.category.nameMm,
        colorCode: stock.variant.color.code,
        colorNameEn: stock.variant.color.nameEn,
        colorNameMm: stock.variant.color.nameMm,
        size: stock.variant.size,
        pcs: stock.currentPcs,
        unitCost: money(stock.avgUnitCost),
        stockValue: money(stock.avgUnitCost.mul(stock.currentPcs)),
        lastSold: lastSold ? lastSold.toISOString() : null,
        daysIdle: lastSold
          ? Math.max(0, Math.floor((now - lastSold.getTime()) / 86_400_000))
          : null,
      };
    })
    .sort((left, right) => {
      if (left.daysIdle === null && right.daysIdle === null) {
        return left.itemCode.localeCompare(right.itemCode);
      }
      if (left.daysIdle === null) return -1;
      if (right.daysIdle === null) return 1;
      return right.daysIdle - left.daysIdle;
    });

  return {
    year: query.year,
    mode: query.mode,
    range: {
      start: range.start.toISOString(),
      end: range.end.toISOString(),
    },
    filters: { category: query.category, channel: query.channel },
    branch: {
      name: user.branchName,
      address: user.branchAddress ?? '',
      phone: user.branchPhone ?? '',
    },
    categories: sortCategories(categories).map((category) => ({
      code: category.code,
      nameEn: category.nameEn,
      nameMm: category.nameMm,
    })),
    months,
    annual: {
      invoices: annualInvoices,
      pcs: annualPcs,
      grossSales: money(annualTotals.grossSales),
      refunds: money(annualTotals.refunds),
      netSales: money(annualTotals.netSales),
      cogs: money(annualTotals.cogs),
      grossProfit: money(annualTotals.grossProfit),
      grossMargin: percent(annualTotals.grossProfit, annualTotals.netSales),
      expenses: money(annualTotals.expenses),
      netProfit: money(annualTotals.netProfit),
      netMargin: percent(annualTotals.netProfit, annualTotals.netSales),
    },
    trend: months.map((month) => ({
      month: month.month,
      label: month.label,
      netSales: month.netSales,
      netProfit: month.netProfit,
    })),
    paymentMix: paymentTotals.map((row) => ({
      account: row.account,
      amount: money(row.amount),
      share: shareOf(row.amount, paymentTotal),
    })),
    channelSplit: channelTotals.map((row) => ({
      channel: row.channel,
      invoices: row.invoices,
      revenue: money(row.revenue),
      share: shareOf(row.revenue, channelRevenue),
    })),
    products,
    categoryPerformance,
    demand,
    slowStock,
  };
}
