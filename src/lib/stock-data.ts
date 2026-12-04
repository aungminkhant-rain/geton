import 'server-only';
import { Prisma } from '@prisma/client';
import { requireUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export type StockRow = {
  id: string;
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
  currentPcs: number;
  sellPrice: string;
  isSet: boolean;
  canSplit: boolean;
  avgUnitCost?: string;
  totalValue?: string;
};

export type StockData = {
  role: 'OWNER' | 'STAFF';
  rows: StockRow[];
  categories: Array<{
    id: string;
    code: string;
    nameEn: string;
    nameMm: string;
    defaultSizes: string[];
  }>;
  colors: Array<{
    id: string;
    code: string;
    nameEn: string;
    nameMm: string;
    hexCode: string | null;
  }>;
  products: Array<{
    id: string;
    nameEn: string;
    nameMm: string;
    categoryId: string;
    categoryCode: string;
    seqNumber: number;
    defaultSellPrice: string;
    defaultCost?: string;
    isSet: boolean;
    splitTopProductId: string | null;
    splitPantProductId: string | null;
    isActive: boolean;
    variantCount: number;
  }>;
  summary: {
    totalVariants: number;
    totalPieces: number;
    lowStock: number;
    outOfStock: number;
    totalValue?: string;
  };
};

export async function getStockData(): Promise<StockData> {
  const user = await requireUser();
  const [stocks, categories, colors, products] = await Promise.all([
    prisma.branchStock.findMany({
      where: { branchId: user.branchId },
      include: {
        variant: {
          include: {
            product: { include: { category: true } },
            color: true,
          },
        },
      },
      orderBy: { variant: { itemCode: 'asc' } },
    }),
    prisma.category.findMany({ orderBy: { code: 'asc' } }),
    prisma.color.findMany({ orderBy: { code: 'asc' } }),
    prisma.product.findMany({
      include: { category: true, _count: { select: { variants: true } } },
      orderBy: [{ categoryId: 'asc' }, { seqNumber: 'asc' }],
    }),
  ]);

  const rows: StockRow[] = stocks.map((stock) => {
    const product = stock.variant.product;
    const common: StockRow = {
      id: stock.id,
      variantId: stock.variantId,
      itemCode: stock.variant.itemCode,
      nameEn: product.nameEn,
      nameMm: product.nameMm,
      categoryCode: product.category.code,
      categoryNameEn: product.category.nameEn,
      categoryNameMm: product.category.nameMm,
      colorCode: stock.variant.color.code,
      colorNameEn: stock.variant.color.nameEn,
      colorNameMm: stock.variant.color.nameMm,
      size: stock.variant.size,
      currentPcs: stock.currentPcs,
      sellPrice: product.defaultSellPrice.toString(),
      isSet: product.isSet,
      canSplit:
        product.isSet &&
        Boolean(product.splitTopProductId && product.splitPantProductId),
    };
    if (user.role === 'OWNER') {
      return {
        ...common,
        avgUnitCost: stock.avgUnitCost.toString(),
        totalValue: stock.avgUnitCost.mul(stock.currentPcs).toString(),
      };
    }
    return common;
  });

  const totalValue =
    user.role === 'OWNER'
      ? stocks
          .reduce(
            (sum, stock) => sum.add(stock.avgUnitCost.mul(stock.currentPcs)),
            new Prisma.Decimal(0),
          )
          .toString()
      : undefined;

  return {
    role: user.role,
    rows,
    categories: categories.map(({ id, code, nameEn, nameMm, defaultSizes }) => ({
      id,
      code,
      nameEn,
      nameMm,
      defaultSizes: Array.isArray(defaultSizes)
        ? defaultSizes.filter((size): size is string => typeof size === 'string')
        : [],
    })),
    colors: colors.map(({ id, code, nameEn, nameMm, hexCode }) => ({
      id,
      code,
      nameEn,
      nameMm,
      hexCode,
    })),
    products: products.map((product) => ({
      id: product.id,
      nameEn: product.nameEn,
      nameMm: product.nameMm,
      categoryId: product.categoryId,
      categoryCode: product.category.code,
      seqNumber: product.seqNumber,
      defaultSellPrice: product.defaultSellPrice.toString(),
      ...(user.role === 'OWNER'
        ? { defaultCost: product.defaultCost.toString() }
        : {}),
      isSet: product.isSet,
      splitTopProductId: product.splitTopProductId,
      splitPantProductId: product.splitPantProductId,
      isActive: product.isActive,
      variantCount: product._count.variants,
    })),
    summary: {
      totalVariants: rows.length,
      totalPieces: rows.reduce((sum, row) => sum + row.currentPcs, 0),
      lowStock: rows.filter((row) => row.currentPcs > 0 && row.currentPcs <= 2)
        .length,
      outOfStock: rows.filter((row) => row.currentPcs === 0).length,
      ...(totalValue === undefined ? {} : { totalValue }),
    },
  };
}
