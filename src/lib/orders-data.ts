import 'server-only';
import { Prisma } from '@prisma/client';
import { requireUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export type OrderItemDto = {
  variantId: string;
  itemCode: string;
  nameEn: string;
  nameMm: string;
  size: string;
  pcs: number;
  actualUnitPrice: string;
};

export type OrderPaymentDto = {
  date: string;
  method: string;
  amount: string;
  note: string | null;
};

export type OrderReturnDto = {
  date: string;
  type: string;
  amount: string;
  method: string | null;
  reason: string;
  processedBy: string;
};

export type OrderDto = {
  id: string;
  invoiceNo: string;
  saleDate: string;
  channel: string;
  customerName: string;
  phone: string;
  address: string;
  subtotal: string;
  discount: string;
  deliveryFee: string;
  grandTotal: string;
  paidAmount: string;
  refundableBalance: string;
  balanceDue: string;
  paymentStatus: string;
  isCod: boolean;
  deliveryStatus: string;
  items: OrderItemDto[];
  payments: OrderPaymentDto[];
  returns: OrderReturnDto[];
};

export type OrdersData = {
  role: 'OWNER' | 'STAFF';
  branchName: string;
  cashierName: string;
  orders: OrderDto[];
  summary: { pending: number; shipped: number; receivables: number; outstanding: string };
  variants: Array<{
    variantId: string;
    itemCode: string;
    nameEn: string;
    currentPcs: number;
    defaultPrice: string;
  }>;
};

export async function getOrdersData(): Promise<OrdersData> {
  const user = await requireUser();
  const [sales, stocks] = await Promise.all([
    prisma.sale.findMany({
      where: { branchId: user.branchId },
      include: {
        customer: true,
        items: { include: { variant: { include: { product: true, color: true } } } },
        payments: true,
        returns: { include: { processedBy: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    }),
    prisma.branchStock.findMany({
      where: {
        branchId: user.branchId,
        variant: { isActive: true, product: { isActive: true } },
      },
      include: { variant: { include: { product: true } } },
      orderBy: { variant: { itemCode: 'asc' } },
    }),
  ]);

  const online = sales.filter((sale) => sale.channel === 'ONLINE');
  const receivables = sales.filter(
    (sale) => sale.balanceDue.gt(0) && sale.deliveryStatus !== 'CANCELLED_RETURNED',
  );

  const orders: OrderDto[] = sales.map((sale) => ({
    id: sale.id,
    invoiceNo: sale.invoiceNo,
    saleDate: sale.saleDate.toISOString(),
    channel: sale.channel,
    customerName: sale.deliveryName ?? sale.customer?.name ?? 'Walk-in customer',
    phone: sale.deliveryPhone ?? sale.customer?.phone ?? '',
    address: sale.deliveryAddress ?? sale.customer?.address ?? '',
    subtotal: sale.subtotal.toString(),
    discount: sale.extraDiscount.toString(),
    deliveryFee: sale.deliveryFee.toString(),
    grandTotal: sale.grandTotal.toString(),
    paidAmount: sale.paidAmount.toString(),
    refundableBalance: Prisma.Decimal.max(
      new Prisma.Decimal(0),
      sale.paidAmount.sub(
        sale.returns.reduce(
          (sum, row) => sum.add(row.refundAmount),
          new Prisma.Decimal(0),
        ),
      ),
    ).toString(),
    balanceDue: sale.balanceDue.toString(),
    paymentStatus: sale.paymentStatus,
    isCod: sale.isCod,
    deliveryStatus: sale.deliveryStatus,
    items: sale.items.map((item) => ({
      variantId: item.variantId,
      itemCode: item.variant.itemCode,
      nameEn: item.variant.product.nameEn,
      nameMm: item.variant.product.nameMm,
      size: `${item.variant.color.code} · ${item.variant.size}`,
      pcs: item.pcs,
      actualUnitPrice: item.actualUnitPrice.toString(),
    })),
    payments: sale.payments.map((payment) => ({
      date: payment.paymentDate.toISOString(),
      method: payment.method,
      amount: payment.amount.toString(),
      note: payment.note,
    })),
    returns: sale.returns.map((item) => ({
      date: item.returnDate.toISOString(),
      type: item.returnType,
      amount: item.refundAmount.toString(),
      method: item.refundOrTopupMethod,
      reason: item.reason,
      processedBy: item.processedBy.fullName,
    })),
  }));

  return {
    role: user.role,
    branchName: user.branchName,
    cashierName: user.fullName,
    orders,
    summary: {
      pending: online.filter((sale) => sale.deliveryStatus === 'PENDING').length,
      shipped: online.filter((sale) => sale.deliveryStatus === 'SHIPPED').length,
      receivables: receivables.length,
      outstanding: receivables
        .reduce((sum, sale) => sum.add(sale.balanceDue), new Prisma.Decimal(0))
        .toString(),
    },
    variants: stocks.map((stock) => ({
      variantId: stock.variantId,
      itemCode: stock.variant.itemCode,
      nameEn: stock.variant.product.nameEn,
      currentPcs: stock.currentPcs,
      defaultPrice: stock.variant.product.defaultSellPrice.toString(),
    })),
  };
}
