import 'server-only';
import { requireUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export type PosVariant = {
  variantId: string;
  itemCode: string;
  productId: string;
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
  defaultSellPrice: string;
  isSet: boolean;
  canSplit: boolean;
};

export type PosSaleLine = {
  variantId: string;
  nameEn: string;
  nameMm: string;
  itemCode: string;
  pcs: number;
  actualUnitPrice: string;
  lineTotal: string;
  costSnapshot?: string;
};

export type PosSale = {
  id: string;
  invoiceNo: string;
  saleDate: string;
  items: number;
  pcs: number;
  subtotal: string;
  discount: string;
  deliveryFee: string;
  grandTotal: string;
  paidAmount: string;
  refundableBalance?: string;
  balanceDue: string;
  paymentStatus: string;
  paymentMethods: string[];
  isCod: boolean;
  totalCost?: string;
  netProfit?: string;
  customerName?: string;
  customerPhone?: string;
  deliveryAddress?: string;
  cashTendered?: string;
  changeDue?: string;
  lines: PosSaleLine[];
};

export type PosData = {
  role: 'OWNER' | 'STAFF';
  cashierName: string;
  branch: { id: string; name: string; address: string; phone: string };
  variants: PosVariant[];
  categories: Array<{ code: string; nameEn: string; nameMm: string }>;
  colors: Array<{ code: string; nameEn: string; nameMm: string }>;
  sizes: string[];
  recentSales: PosSale[];
};

export async function getPosData(): Promise<PosData> {
  const user = await requireUser();
  const [stocks, categories, colors, sales] = await Promise.all([
    prisma.branchStock.findMany({
      where: {
        branchId: user.branchId,
        variant: { isActive: true, product: { isActive: true } },
      },
      include: {
        variant: {
          include: { color: true, product: { include: { category: true } } },
        },
      },
      orderBy: { variant: { itemCode: 'asc' } },
    }),
    prisma.category.findMany({ orderBy: { code: 'asc' } }),
    prisma.color.findMany({ orderBy: { code: 'asc' } }),
    prisma.sale.findMany({
      where: { branchId: user.branchId },
      include: {
        customer: true,
        items: { include: { variant: { include: { product: true } } } },
        payments: true,
        returns: { select: { refundAmount: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
    }),
  ]);

  const variants: PosVariant[] = stocks.map((stock) => {
    const product = stock.variant.product;
    return {
      variantId: stock.variantId,
      itemCode: stock.variant.itemCode,
      productId: product.id,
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
      defaultSellPrice: product.defaultSellPrice.toString(),
      isSet: product.isSet,
      canSplit: product.isSet && Boolean(product.splitTopProductId && product.splitPantProductId),
    };
  });

  const recentSales: PosSale[] = sales.map((sale) => ({
    id: sale.id,
    invoiceNo: sale.invoiceNo,
    saleDate: sale.saleDate.toISOString(),
    items: sale.items.length,
    pcs: sale.items.reduce((sum, item) => sum + item.pcs, 0),
    subtotal: sale.subtotal.toString(),
    discount: sale.extraDiscount.toString(),
    deliveryFee: sale.deliveryFee.toString(),
    grandTotal: sale.grandTotal.toString(),
    paidAmount: sale.paidAmount.toString(),
    refundableBalance: Math.max(
      0,
      Number(sale.paidAmount) -
        sale.returns.reduce((sum, row) => sum + Number(row.refundAmount), 0),
    ).toString(),
    balanceDue: sale.balanceDue.toString(),
    paymentStatus: sale.paymentStatus,
    paymentMethods: Array.from(new Set(sale.payments.map((payment) => payment.method))),
    isCod: sale.isCod,
    ...(user.role === 'OWNER'
      ? { totalCost: sale.totalCost.toString(), netProfit: sale.netProfit.toString() }
      : {}),
    ...(sale.deliveryName || sale.customer
      ? {
          customerName: sale.deliveryName ?? sale.customer?.name ?? undefined,
          customerPhone: sale.deliveryPhone ?? sale.customer?.phone ?? undefined,
          deliveryAddress: sale.deliveryAddress ?? sale.customer?.address ?? undefined,
        }
      : {}),
    lines: sale.items.map((item) => ({
      variantId: item.variantId,
      nameEn: item.variant.product.nameEn,
      nameMm: item.variant.product.nameMm,
      itemCode: item.variant.itemCode,
      pcs: item.pcs,
      actualUnitPrice: item.actualUnitPrice.toString(),
      lineTotal: item.lineTotal.toString(),
      ...(user.role === 'OWNER' ? { costSnapshot: item.costSnapshot.toString() } : {}),
    })),
  }));

  return {
    role: user.role,
    cashierName: user.fullName,
    branch: {
      id: user.branchId,
      name: user.branchName,
      address: user.branchAddress ?? '',
      phone: user.branchPhone ?? '',
    },
    variants,
    categories: categories.map(({ code, nameEn, nameMm }) => ({ code, nameEn, nameMm })),
    colors: colors.map(({ code, nameEn, nameMm }) => ({ code, nameEn, nameMm })),
    sizes: Array.from(new Set(variants.map((variant) => variant.size))).sort(),
    recentSales,
  };
}
