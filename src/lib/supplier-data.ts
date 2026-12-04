import 'server-only';
import { Prisma } from '@prisma/client';
import { assertOwner, requireOwner } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

type SupplierSummary = {
  id: string;
  name: string;
  phone: string;
  address: string;
  note: string;
  poCount: number;
  totalPurchased: string;
  totalPaid: string;
  balanceDue: string;
};

type OrderItem = {
  id: string;
  variantId: string;
  itemCode: string;
  nameEn: string;
  nameMm: string;
  colorSize: string;
  pcs: number;
  unitCost: string;
  lineTotal: string;
};

type Order = {
  id: string;
  poNo: string;
  date: string;
  supplierId: string;
  supplierName: string;
  supplierPhone: string;
  status: string;
  totalAmount: string;
  paidAmount: string;
  balanceDue: string;
  items: OrderItem[];
  payments: Array<{
    date: string;
    method: string;
    amount: string;
    note: string | null;
  }>;
};

export type SupplierData = {
  suppliers: SupplierSummary[];
  orders: Order[];
  variants: Array<{
    id: string;
    itemCode: string;
    nameEn: string;
    nameMm: string;
    defaultCost: string;
    avgCost: string;
    currentPcs: number;
  }>;
  summary: {
    supplierCount: number;
    openOrders: number;
    balanceDue: string;
    purchased: string;
  };
};

export async function getSupplierData(): Promise<SupplierData> {
  const user = await requireOwner();
  assertOwner(user);

  const [suppliers, orders, stocks] = await Promise.all([
    prisma.supplier.findMany({
      include: {
        purchaseOrders: {
          where: { branchId: user.branchId },
          include: { payments: true },
        },
      },
      orderBy: { name: 'asc' },
    }),
    prisma.purchaseOrder.findMany({
      where: { branchId: user.branchId },
      include: {
        supplier: true,
        items: {
          include: { variant: { include: { product: true, color: true } } },
        },
        payments: { orderBy: { paymentDate: 'desc' } },
      },
      orderBy: [{ poDate: 'desc' }, { poNo: 'desc' }],
      take: 300,
    }),
    prisma.branchStock.findMany({
      where: { branchId: user.branchId },
      include: { variant: { include: { product: true } } },
      orderBy: { variant: { itemCode: 'asc' } },
    }),
  ]);

  const zero = new Prisma.Decimal(0);

  const ordersDto: Order[] = orders.map((po) => ({
    id: po.id,
    poNo: po.poNo,
    date: po.poDate.toISOString(),
    supplierId: po.supplierId,
    supplierName: po.supplier.name,
    supplierPhone: po.supplier.phone ?? '',
    status: po.status,
    totalAmount: po.totalAmount.toString(),
    paidAmount: po.paidAmount.toString(),
    balanceDue: po.balanceDue.toString(),
    items: po.items.map((item) => ({
      id: item.id,
      variantId: item.variantId,
      itemCode: item.variant.itemCode,
      nameEn: item.variant.product.nameEn,
      nameMm: item.variant.product.nameMm,
      colorSize: `${item.variant.color.code} · ${item.variant.size}`,
      pcs: item.pcs,
      unitCost: item.unitCost.toString(),
      lineTotal: item.lineTotal.toString(),
    })),
    payments: po.payments.map((payment) => ({
      date: payment.paymentDate.toISOString(),
      method: payment.method,
      amount: payment.amount.toString(),
      note: payment.note,
    })),
  }));

  const supplierDto: SupplierSummary[] = suppliers.map((supplier) => ({
    id: supplier.id,
    name: supplier.name,
    phone: supplier.phone ?? '',
    address: supplier.address ?? '',
    note: supplier.note ?? '',
    poCount: supplier.purchaseOrders.length,
    totalPurchased: supplier.purchaseOrders
      .reduce((sum, row) => sum.add(row.totalAmount), zero)
      .toString(),
    totalPaid: supplier.purchaseOrders
      .reduce((sum, row) => sum.add(row.paidAmount), zero)
      .toString(),
    balanceDue: supplier.purchaseOrders
      .reduce((sum, row) => sum.add(row.balanceDue), zero)
      .toString(),
  }));

  return {
    suppliers: supplierDto,
    orders: ordersDto,
    variants: stocks.map((stock) => ({
      id: stock.variantId,
      itemCode: stock.variant.itemCode,
      nameEn: stock.variant.product.nameEn,
      nameMm: stock.variant.product.nameMm,
      defaultCost: stock.variant.product.defaultCost.toString(),
      avgCost: stock.avgUnitCost.toString(),
      currentPcs: stock.currentPcs,
    })),
    summary: {
      supplierCount: supplierDto.length,
      openOrders: orders.filter((po) => po.balanceDue.gt(0)).length,
      balanceDue: orders
        .reduce((sum, po) => sum.add(po.balanceDue), zero)
        .toString(),
      purchased: orders
        .reduce((sum, po) => sum.add(po.totalAmount), zero)
        .toString(),
    },
  };
}
