'use server';

import { z } from 'zod';
import {
  Prisma,
  PaymentMethod,
  PaymentType,
  SaleChannel,
  PaymentStatus,
  DeliveryStatus,
  LedgerSource,
  MovementType,
} from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { assertOwner, requireOwner, requireUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  lineProfit,
  lineTotal,
  splitSetCost,
  weightedAverageCost,
} from '@/lib/accounting';
import { generateItemCode } from '@/lib/item-code';
import { logSystemEvent } from '@/lib/audit';
import {
  assertOpenPeriod,
  getStoreTodayUtc,
  postLedgerEntry,
  recalculateAccountBalances,
  toUtcDateOnly,
  withUniqueRetry,
} from '@/lib/ledger';

export type SalesActionResult<T = void> =
  | { ok: true; data?: T }
  | { ok: false; error: string };

function formatError(error: unknown): string {
  if (error instanceof z.ZodError) {
    return error.issues[0]?.message ?? 'Invalid input values.';
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') return 'A duplicate invoice number occurred. Please retry.';
    if (error.code === 'P2025') return 'Record not found.';
    if (error.code === 'P2028') return 'Request timed out. Please try again.';
  }
  if (error instanceof Error && error.message) return error.message;
  return 'Unable to complete action. Please try again.';
}

const paymentSchema = z.object({
  method: z.enum(['KBZPAY', 'AYAPAY', 'CASH']),
  amount: z.coerce.number().positive().finite(),
});

const checkoutSchema = z.object({
  channel: z.enum(['WALK_IN', 'ONLINE']),
  lines: z
    .array(
      z.object({
        variantId: z.string().uuid(),
        pcs: z.coerce.number().int().positive(),
        actualUnitPrice: z.coerce.number().nonnegative().finite(),
      }),
    )
    .min(1),
  discount: z.coerce.number().nonnegative().finite(),
  deliveryFee: z.coerce.number().nonnegative().finite(),
  payments: z.array(paymentSchema),
  customerName: z.string().trim().max(160),
  customerPhone: z.string().trim().max(40),
  customerAddress: z.string().trim().max(500),
  isCod: z.boolean(),
  saleDate: z.coerce.date().optional(),
});

const splitSchema = z.object({
  variantId: z.string().uuid(),
  pcs: z.coerce.number().int().positive().default(1),
});

const deliveryStatusSchema = z.object({
  saleId: z.string().uuid(),
  status: z.enum(['SHIPPED', 'DELIVERED', 'CANCELLED_RETURNED']),
  actionDate: z.coerce.date().optional(),
});

const recordPaymentSchema = z.object({
  saleId: z.string().uuid(),
  amount: z.coerce.number().positive().finite(),
  method: z.enum(['KBZPAY', 'AYAPAY', 'CASH']),
  paymentDate: z.coerce.date().optional(),
  note: z.string().trim().max(240).optional(),
});

const returnItemSchema = z.object({
  variantId: z.string().uuid(),
  pcs: z.coerce.number().int().positive(),
});

const saleReturnSchema = z.object({
  saleId: z.string().uuid(),
  type: z.enum(['EXCHANGE', 'REFUND']),
  returnDate: z.coerce.date().optional(),
  returnedItems: z.array(returnItemSchema).min(1),
  replacementItems: z.array(returnItemSchema).default([]),
  replacementPrices: z
    .array(
      z.object({
        variantId: z.string().uuid(),
        unitPrice: z.coerce.number().nonnegative().finite(),
      }),
    )
    .default([]),
  refundAmount: z.coerce.number().nonnegative().finite().default(0),
  method: z.enum(['KBZPAY', 'AYAPAY', 'CASH']).optional(),
  reason: z.string().trim().min(1).max(500),
});

const TX_OPTIONS = { maxWait: 10_000, timeout: 20_000 } as const;

function fail(message: string): never {
  throw new Error(message);
}

function invoiceDate(date: Date): string {
  return date.toISOString().slice(0, 10).replaceAll('-', '');
}

async function nextInvoice(
  tx: Prisma.TransactionClient,
  date: Date,
): Promise<string> {
  const prefix = `INV-${invoiceDate(date)}-`;
  // invoiceNo is globally unique across all branches.
  const latest = await tx.sale.findFirst({
    where: { invoiceNo: { startsWith: prefix } },
    orderBy: { invoiceNo: 'desc' },
    select: { invoiceNo: true },
  });
  const suffix = latest ? Number(latest.invoiceNo.slice(prefix.length)) : 0;
  const next = Number.isFinite(suffix) ? suffix + 1 : 1;
  return `${prefix}${String(next).padStart(4, '0')}`;
}

function revalidateSalesViews(): void {
  for (const locale of ['en', 'mm'] as const) {
    revalidatePath(`/${locale}/pos`);
    revalidatePath(`/${locale}/orders`);
    revalidatePath(`/${locale}/stock`);
    revalidatePath(`/${locale}/owner/dashboard`);
    revalidatePath(`/${locale}/owner/ledger`);
    revalidatePath(`/${locale}/owner/closing`);
    revalidatePath(`/${locale}/owner/reports`);
    revalidatePath(`/${locale}/owner/logs`);
  }
}

export async function checkoutSale(
  input: z.input<typeof checkoutSchema>,
): Promise<SalesActionResult<{ saleId: string; invoiceNo: string }>> {
  const user = await requireUser();
  try {
    const data = checkoutSchema.parse(input);
    const saleDate = data.saleDate
      ? toUtcDateOnly(data.saleDate)
      : getStoreTodayUtc();

    const result = await withUniqueRetry(() =>
      prisma.$transaction(async (tx) => {
      await assertOpenPeriod(tx, user.branchId, saleDate);

      const requestedQtyByVariant = new Map<string, number>();
      for (const line of data.lines) {
        requestedQtyByVariant.set(
          line.variantId,
          (requestedQtyByVariant.get(line.variantId) ?? 0) + line.pcs,
        );
      }

      const variantIds = Array.from(requestedQtyByVariant.keys());
      const stocks = await tx.branchStock.findMany({
        where: { branchId: user.branchId, variantId: { in: variantIds } },
        include: { variant: { include: { product: true } } },
      });
      const stockMap = new Map(stocks.map((stock) => [stock.variantId, stock]));

      for (const [variantId, totalPcs] of requestedQtyByVariant) {
        const stock = stockMap.get(variantId);
        if (!stock) {
          fail(`Stock record not found for ${variantId}`);
        }
        if (!stock.variant.isActive || !stock.variant.product.isActive) {
          fail(`Product ${stock.variant.itemCode} is inactive`);
        }
        if (stock.currentPcs < totalPcs) {
          fail(`Insufficient stock for ${stock.variant.itemCode}`);
        }
      }

      let subtotal = new Prisma.Decimal(0);
      let totalCost = new Prisma.Decimal(0);
      const itemData: Array<{
        variantId: string;
        pcs: number;
        defaultPriceSnapshot: Prisma.Decimal;
        actualUnitPrice: Prisma.Decimal;
        lineTotal: Prisma.Decimal;
        costSnapshot: Prisma.Decimal;
        lineProfit: Prisma.Decimal;
      }> = [];

      for (const line of data.lines) {
        const stock = stockMap.get(line.variantId)!;
        const price = new Prisma.Decimal(line.actualUnitPrice);
        const total = lineTotal(line.pcs, price);
        const profit = lineProfit(line.pcs, price, stock.avgUnitCost);
        subtotal = subtotal.add(total);
        totalCost = totalCost.add(stock.avgUnitCost.mul(line.pcs));
        itemData.push({
          variantId: line.variantId,
          pcs: line.pcs,
          defaultPriceSnapshot: stock.variant.product.defaultSellPrice,
          actualUnitPrice: price,
          lineTotal: total,
          costSnapshot: stock.avgUnitCost,
          lineProfit: profit,
        });
      }

      const discount = new Prisma.Decimal(data.discount);
      if (discount.gt(subtotal)) {
        fail('Discount cannot exceed subtotal');
      }

      const deliveryFee =
        data.channel === 'ONLINE'
          ? new Prisma.Decimal(data.deliveryFee)
          : new Prisma.Decimal(0);
      const grandTotal = subtotal.sub(discount).add(deliveryFee);

      // Consolidate split payments by account so ledger rows stay deterministic.
      const paymentTotalsByMethod = new Map<PaymentMethod, Prisma.Decimal>();
      for (const payment of data.payments) {
        const amount = new Prisma.Decimal(payment.amount);
        if (amount.lte(0)) continue;
        const method = payment.method as PaymentMethod;
        paymentTotalsByMethod.set(
          method,
          (paymentTotalsByMethod.get(method) ?? new Prisma.Decimal(0)).add(
            amount,
          ),
        );
      }

      const paidAmount = Array.from(paymentTotalsByMethod.values()).reduce(
        (sum, amount) => sum.add(amount),
        new Prisma.Decimal(0),
      );
      const balanceDue = grandTotal.sub(paidAmount);

      if (paidAmount.gt(grandTotal)) {
        fail('Payments cannot exceed the grand total');
      }
      if (balanceDue.gt(0) && (!data.customerName || !data.customerPhone)) {
        fail('Customer name and phone are required for unpaid balances');
      }
      if (
        data.channel === 'ONLINE' &&
        (!data.customerName || !data.customerPhone || !data.customerAddress)
      ) {
        fail('Online sales require customer name, phone, and address');
      }

      let customerId: string | null = null;
      if (data.customerName && data.customerPhone) {
        const existing = await tx.customer.findFirst({
          where: { phone: data.customerPhone },
        });
        const customer = existing
          ? await tx.customer.update({
              where: { id: existing.id },
              data: {
                name: data.customerName,
                address: data.customerAddress || existing.address,
              },
            })
          : await tx.customer.create({
              data: {
                name: data.customerName,
                phone: data.customerPhone,
                address: data.customerAddress || null,
              },
            });
        customerId = customer.id;
      }

      const invoiceNo = await nextInvoice(tx, saleDate);
      const status: PaymentStatus = balanceDue.lte(0)
        ? 'PAID'
        : paidAmount.gt(0)
          ? 'PARTIAL'
          : 'UNPAID';
      const isCod = data.channel === 'ONLINE' && data.isCod;

      const sale = await tx.sale.create({
        data: {
          invoiceNo,
          branchId: user.branchId,
          saleDate,
          channel: data.channel as SaleChannel,
          customerId,
          subtotal,
          extraDiscount: discount,
          deliveryFee,
          grandTotal,
          totalCost,
          netProfit: itemData
            .reduce((sum, item) => sum.add(item.lineProfit), new Prisma.Decimal(0))
            .sub(discount),
          paidAmount,
          balanceDue,
          paymentStatus: status,
          isCod,
          deliveryStatus: data.channel === 'ONLINE' ? 'PENDING' : 'NONE',
          deliveryName: data.customerName || null,
          deliveryPhone: data.customerPhone || null,
          deliveryAddress: data.customerAddress || null,
          createdById: user.id,
          items: { create: itemData },
        },
      });

      for (const item of itemData) {
        const stock = stockMap.get(item.variantId)!;
        await tx.branchStock.update({
          where: { id: stock.id },
          data: { currentPcs: { decrement: item.pcs } },
        });
      }
      await tx.stockMovement.createMany({
        data: itemData.map((item) => ({
          branchId: user.branchId,
          variantId: item.variantId,
          movementType: MovementType.SALE,
          qtyChange: -item.pcs,
          unitCost: item.costSnapshot,
          referenceType: 'SALE',
          referenceId: sale.id,
          createdById: user.id,
        })),
      });

      for (const [method, amount] of paymentTotalsByMethod) {
        await tx.salePayment.create({
          data: {
            saleId: sale.id,
            paymentDate: saleDate,
            method,
            amount,
            paymentType: balanceDue.gt(0)
              ? PaymentType.DEPOSIT
              : PaymentType.IMMEDIATE,
            recordedById: user.id,
          },
        });
        await postLedgerEntry(tx, user.id, user.branchId, {
          entryDate: saleDate,
          account: method,
          amount,
          direction: 'IN',
          sourceType: LedgerSource.SALE,
          referenceId: sale.id,
          subject: `Sale ${invoiceNo}`,
        });
      }

      await logSystemEvent(tx, {
        branchId: user.branchId,
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'SALE_CREATED',
        entityType: 'SALE',
        entityId: sale.id,
        summary: `Sold ${itemData.reduce((sum, item) => sum + item.pcs, 0)} pcs on ${invoiceNo} (${grandTotal.toString()} MMK)`,
        metadata: {
          invoiceNo,
          channel: data.channel,
          paymentStatus: status,
          paymentCount: paymentTotalsByMethod.size,
        },
      });

      return { saleId: sale.id, invoiceNo };
    }, TX_OPTIONS),
    );

    revalidateSalesViews();
    return { ok: true, data: result };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}

export async function splitCoatSet(
  input: z.input<typeof splitSchema>,
): Promise<SalesActionResult> {
  const user = await requireUser();
  try {
    const data = splitSchema.parse(input);

    await prisma.$transaction(async (tx) => {
    await assertOpenPeriod(tx, user.branchId, getStoreTodayUtc());

    const setStock = await tx.branchStock.findUnique({
      where: {
        branchId_variantId: {
          branchId: user.branchId,
          variantId: data.variantId,
        },
      },
      include: { variant: { include: { product: true, color: true } } },
    });

    if (
      !setStock ||
      !setStock.variant.product.isSet ||
      !setStock.variant.product.splitTopProductId ||
      !setStock.variant.product.splitPantProductId
    ) {
      fail('This variant is not configured as a split set');
    }

    if (
      setStock.variant.product.splitTopProductId === setStock.variant.productId ||
      setStock.variant.product.splitPantProductId === setStock.variant.productId
    ) {
      fail('Set cannot split into itself');
    }

    if (setStock.currentPcs < data.pcs) {
      fail('Insufficient set stock');
    }

    const top = await tx.product.findUnique({
      where: { id: setStock.variant.product.splitTopProductId },
      include: { category: true },
    });
    const pant = await tx.product.findUnique({
      where: { id: setStock.variant.product.splitPantProductId },
      include: { category: true },
    });
    if (!top || !pant) fail('Split products not found');

    const ensure = async (product: typeof top) => {
      const code = generateItemCode({
        categoryCode: product.category.code as Parameters<
          typeof generateItemCode
        >[0]['categoryCode'],
        sequence: product.seqNumber,
        colorCode: setStock.variant.color.code,
        size: setStock.variant.size,
      });
      const variant = await tx.productVariant.upsert({
        where: { itemCode: code },
        update: {},
        create: {
          productId: product.id,
          colorId: setStock.variant.colorId,
          size: setStock.variant.size,
          itemCode: code,
        },
      });
      return tx.branchStock.upsert({
        where: {
          branchId_variantId: {
            branchId: user.branchId,
            variantId: variant.id,
          },
        },
        update: {},
        create: { branchId: user.branchId, variantId: variant.id },
      });
    };

    const topStock = await ensure(top);
    const pantStock = await ensure(pant);

    const { topCost, pantCost } = splitSetCost(
      setStock.avgUnitCost,
      setStock.variant.product.topCostRatio,
    );

    const update = async (
      stock: typeof topStock,
      qty: number,
      cost: Prisma.Decimal,
    ) => {
      const avg = weightedAverageCost(
        stock.currentPcs,
        stock.avgUnitCost,
        qty,
        cost,
      );
      await tx.branchStock.update({
        where: { id: stock.id },
        data: { currentPcs: { increment: qty }, avgUnitCost: avg },
      });
    };

    await tx.branchStock.update({
      where: { id: setStock.id },
      data: { currentPcs: { decrement: data.pcs } },
    });
    await update(topStock, data.pcs, topCost);
    await update(pantStock, data.pcs, pantCost);

    await tx.stockMovement.createMany({
      data: [
        {
          branchId: user.branchId,
          variantId: setStock.variantId,
          movementType: MovementType.SET_SPLIT_OUT,
          qtyChange: -data.pcs,
          unitCost: setStock.avgUnitCost,
          referenceType: 'SET_SPLIT',
          createdById: user.id,
        },
        {
          branchId: user.branchId,
          variantId: topStock.variantId,
          movementType: MovementType.SET_SPLIT_IN,
          qtyChange: data.pcs,
          unitCost: topCost,
          referenceType: 'SET_SPLIT',
          createdById: user.id,
        },
        {
          branchId: user.branchId,
          variantId: pantStock.variantId,
          movementType: MovementType.SET_SPLIT_IN,
          qtyChange: data.pcs,
          unitCost: pantCost,
          referenceType: 'SET_SPLIT',
          createdById: user.id,
        },
      ],
    });

    await logSystemEvent(tx, {
      branchId: user.branchId,
      actorUserId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'SET_SPLIT',
      entityType: 'VARIANT',
      entityId: setStock.variantId,
      summary: `Split ${data.pcs} set${data.pcs === 1 ? '' : 's'} from ${setStock.variant.itemCode}`,
      metadata: {
        quantity: data.pcs,
        topVariantId: topStock.variantId,
        pantVariantId: pantStock.variantId,
      },
    });
  }, TX_OPTIONS);

    revalidateSalesViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}

export async function updateDeliveryStatus(
  input: z.input<typeof deliveryStatusSchema>,
): Promise<SalesActionResult> {
  const user = await requireUser();
  try {
    const data = deliveryStatusSchema.parse(input);
    const actionDate = data.actionDate
      ? toUtcDateOnly(data.actionDate)
      : getStoreTodayUtc();

    await prisma.$transaction(async (tx) => {
    await assertOpenPeriod(tx, user.branchId, actionDate);

    const sale = await tx.sale.findFirst({
      where: { id: data.saleId, branchId: user.branchId },
      include: { items: true, returns: { select: { id: true } } },
    });
    if (!sale || sale.channel !== SaleChannel.ONLINE) {
      fail('Online order not found');
    }
    if (data.status === 'SHIPPED' && sale.deliveryStatus !== DeliveryStatus.PENDING) {
      fail('Order must be pending before shipment');
    }
    if (data.status === 'DELIVERED' && sale.deliveryStatus !== DeliveryStatus.SHIPPED) {
      fail('Order must be shipped before delivery');
    }

    if (data.status === 'CANCELLED_RETURNED') {
      if (sale.deliveryStatus === DeliveryStatus.CANCELLED_RETURNED) {
        fail('Order has already been returned');
      }
      if (sale.paidAmount.gt(0)) {
        fail('Refund received payments before returning this order');
      }
      if (sale.returns.length > 0) {
        fail('Orders with processed returns cannot be cancelled');
      }

      for (const item of sale.items) {
        const stock = await tx.branchStock.findUnique({
          where: {
            branchId_variantId: {
              branchId: user.branchId,
              variantId: item.variantId,
            },
          },
        });
        if (!stock) fail('Stock record not found');
        await tx.branchStock.update({
          where: { id: stock.id },
          data: { currentPcs: { increment: item.pcs } },
        });
        await tx.stockMovement.create({
          data: {
            branchId: user.branchId,
            variantId: item.variantId,
            movementType: MovementType.RETURN_IN,
            qtyChange: item.pcs,
            unitCost: item.costSnapshot,
            referenceType: 'ORDER_DELIVERY_RETURN',
            referenceId: sale.id,
            createdById: user.id,
          },
        });
      }

      await tx.sale.update({
        where: { id: sale.id },
        data: {
          deliveryStatus: DeliveryStatus.CANCELLED_RETURNED,
          paymentStatus: PaymentStatus.REFUNDED,
          balanceDue: new Prisma.Decimal(0),
          totalCost: new Prisma.Decimal(0),
          netProfit: new Prisma.Decimal(0),
        },
      });
      await logSystemEvent(tx, {
        branchId: user.branchId,
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'ORDER_DELIVERY_RETURNED',
        entityType: 'SALE',
        entityId: sale.id,
        summary: `Returned unpaid order ${sale.invoiceNo}`,
        metadata: { invoiceNo: sale.invoiceNo },
      });
      return;
    }

    await tx.sale.update({
      where: { id: sale.id },
      data: { deliveryStatus: data.status },
    });
    await logSystemEvent(tx, {
      branchId: user.branchId,
      actorUserId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'ORDER_STATUS_UPDATED',
      entityType: 'SALE',
      entityId: sale.id,
      summary: `Updated ${sale.invoiceNo} to ${data.status}`,
      metadata: { status: data.status },
    });
  }, TX_OPTIONS);

    revalidateSalesViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}

export async function recordSalePayment(
  input: z.input<typeof recordPaymentSchema>,
): Promise<SalesActionResult> {
  const user = await requireUser();
  try {
    const data = recordPaymentSchema.parse(input);
    const paymentDate = data.paymentDate
      ? toUtcDateOnly(data.paymentDate)
      : getStoreTodayUtc();

    await prisma.$transaction(async (tx) => {
    await assertOpenPeriod(tx, user.branchId, paymentDate);

    const sale = await tx.sale.findFirst({
      where: { id: data.saleId, branchId: user.branchId },
      select: {
        id: true,
        invoiceNo: true,
        balanceDue: true,
        paidAmount: true,
        isCod: true,
        deliveryStatus: true,
        paymentStatus: true,
      },
    });
    if (!sale) fail('Sale not found');
    if (
      sale.deliveryStatus === DeliveryStatus.CANCELLED_RETURNED ||
      sale.paymentStatus === PaymentStatus.REFUNDED
    ) {
      fail('Cannot record payment on a cancelled or refunded order');
    }

    const amount = new Prisma.Decimal(data.amount);
    if (amount.gt(sale.balanceDue) || amount.lte(0)) {
      fail('Payment must be within the outstanding balance');
    }

    const balanceDue = sale.balanceDue.sub(amount);
    await tx.salePayment.create({
      data: {
        saleId: sale.id,
        paymentDate,
        method: data.method,
        amount,
        paymentType: sale.isCod
          ? PaymentType.COD_SETTLEMENT
          : PaymentType.CREDIT_SETTLEMENT,
        note: data.note?.trim() || null,
        recordedById: user.id,
      },
    });

    await tx.sale.update({
      where: { id: sale.id },
      data: {
        paidAmount: sale.paidAmount.add(amount),
        balanceDue,
        paymentStatus: balanceDue.eq(0)
          ? PaymentStatus.PAID
          : PaymentStatus.PARTIAL,
      },
    });

    await postLedgerEntry(tx, user.id, user.branchId, {
      entryDate: paymentDate,
      account: data.method,
      amount,
      direction: 'IN',
      sourceType: LedgerSource.SALE_PAYMENT,
      referenceId: sale.id,
      subject: `Sale ${sale.invoiceNo} payment`,
    });

    await logSystemEvent(tx, {
      branchId: user.branchId,
      actorUserId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'SALE_PAYMENT_RECORDED',
      entityType: 'SALE',
      entityId: sale.id,
      summary: `Recorded ${amount.toString()} MMK for ${sale.invoiceNo}`,
      metadata: {
        invoiceNo: sale.invoiceNo,
        amount: amount.toString(),
        method: data.method,
        remainingBalance: balanceDue.toString(),
      },
    });
  }, TX_OPTIONS);

    revalidateSalesViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}

export async function processSaleReturn(
  input: z.input<typeof saleReturnSchema>,
): Promise<SalesActionResult> {
  const user = await requireUser();
  try {
    const data = saleReturnSchema.parse(input);
    const returnDate = data.returnDate
      ? toUtcDateOnly(data.returnDate)
      : getStoreTodayUtc();

    await prisma.$transaction(async (tx) => {
    await assertOpenPeriod(tx, user.branchId, returnDate);

    const sale = await tx.sale.findFirst({
      where: { id: data.saleId, branchId: user.branchId },
      include: { items: true, returns: true },
    });
    if (!sale) fail('Sale not found');
    if (sale.deliveryStatus === DeliveryStatus.CANCELLED_RETURNED) {
      fail('Cannot process a return on a cancelled order');
    }

    const returnedSoFar = new Map<string, number>();
    for (const item of sale.returns) {
      const rows: unknown = item.returnItems ?? [
        { variantId: item.returnedVariantId, pcs: item.returnedPcs },
      ];
      if (Array.isArray(rows)) {
        for (const row of rows) {
          if (
            typeof row === 'object' &&
            row !== null &&
            'variantId' in row &&
            'pcs' in row &&
            typeof row.variantId === 'string' &&
            typeof row.pcs === 'number'
          ) {
            returnedSoFar.set(
              row.variantId,
              (returnedSoFar.get(row.variantId) ?? 0) + row.pcs,
            );
          }
        }
      }
    }

    // Aggregate duplicate variant IDs in request payload before checking limits.
    const requestedReturnByVariant = new Map<string, number>();
    for (const item of data.returnedItems) {
      requestedReturnByVariant.set(
        item.variantId,
        (requestedReturnByVariant.get(item.variantId) ?? 0) + item.pcs,
      );
    }

    for (const [variantId, pcs] of requestedReturnByVariant) {
      const sold = sale.items
        .filter((line) => line.variantId === variantId)
        .reduce((sum, line) => sum + line.pcs, 0);
      if (pcs > sold - (returnedSoFar.get(variantId) ?? 0)) {
        fail('Return quantity exceeds remaining sold quantity');
      }
    }

    if (data.type === 'EXCHANGE' && data.replacementItems.length === 0) {
      fail('Exchange requires replacement items');
    }

    const requestedReplacementByVariant = new Map<string, number>();
    for (const item of data.replacementItems) {
      requestedReplacementByVariant.set(
        item.variantId,
        (requestedReplacementByVariant.get(item.variantId) ?? 0) + item.pcs,
      );
    }

    const prices = new Map(
      data.replacementPrices.map((item) => [
        item.variantId,
        new Prisma.Decimal(item.unitPrice),
      ]),
    );

    const returnedTotal = Array.from(requestedReturnByVariant.entries()).reduce(
      (sum, [variantId, pcs]) => {
        const original = sale.items.find((line) => line.variantId === variantId);
        return sum.add(
          new Prisma.Decimal(original?.actualUnitPrice ?? 0).mul(pcs),
        );
      },
      new Prisma.Decimal(0),
    );

    const replacementTotal = Array.from(
      requestedReplacementByVariant.entries(),
    ).reduce(
      (sum, [variantId, pcs]) =>
        sum.add((prices.get(variantId) ?? new Prisma.Decimal(0)).mul(pcs)),
      new Prisma.Decimal(0),
    );

    const diff =
      data.type === 'EXCHANGE'
        ? replacementTotal.sub(returnedTotal)
        : new Prisma.Decimal(0);

    const previousRefunds = sale.returns.reduce(
      (sum, row) => sum.add(row.refundAmount),
      new Prisma.Decimal(0),
    );
    const refundableBalance = sale.paidAmount.sub(previousRefunds);

    const refundAmount =
      data.type === 'REFUND'
        ? new Prisma.Decimal(data.refundAmount)
        : diff.lt(0)
          ? diff.abs()
          : new Prisma.Decimal(0);

    if (
      data.type === 'REFUND' &&
      (refundAmount.lte(0) || refundAmount.gt(refundableBalance))
    ) {
      fail('Refund amount is outside the refundable paid balance');
    }
    if (
      data.type === 'EXCHANGE' &&
      refundAmount.gt(0) &&
      refundAmount.gt(refundableBalance)
    ) {
      fail('Exchange refund exceeds the refundable paid balance');
    }
    if ((refundAmount.gt(0) || diff.gt(0)) && !data.method) {
      fail('Payment or refund method is required');
    }

    const normalizedReturnedItems = Array.from(
      requestedReturnByVariant.entries(),
    ).map(([variantId, pcs]) => ({ variantId, pcs }));
    const normalizedReplacementItems = Array.from(
      requestedReplacementByVariant.entries(),
    ).map(([variantId, pcs]) => ({ variantId, pcs }));

    const first = normalizedReturnedItems[0];
    const replacement = normalizedReplacementItems[0];

    // Create the return header first so stock movements can reference saleReturn.id.
    const saleReturn = await tx.saleReturn.create({
      data: {
        originalSaleId: sale.id,
        branchId: user.branchId,
        returnDate,
        returnType: data.type,
        returnedVariantId: first.variantId,
        returnedPcs: first.pcs,
        replacementVariantId: replacement?.variantId ?? null,
        replacementPcs: replacement?.pcs ?? null,
        priceDifference: diff,
        refundAmount,
        refundOrTopupMethod: data.method ?? null,
        reason: data.reason,
        returnItems: normalizedReturnedItems as Prisma.InputJsonValue,
        processedById: user.id,
      },
    });

    for (const item of normalizedReturnedItems) {
      const stock = await tx.branchStock.findUnique({
        where: {
          branchId_variantId: {
            branchId: user.branchId,
            variantId: item.variantId,
          },
        },
      });
      if (!stock) fail('Returned stock record not found');
      const originalLine = sale.items.find(
        (line) => line.variantId === item.variantId,
      );
      await tx.branchStock.update({
        where: { id: stock.id },
        data: { currentPcs: { increment: item.pcs } },
      });
      await tx.stockMovement.create({
        data: {
          branchId: user.branchId,
          variantId: item.variantId,
          movementType:
            data.type === 'EXCHANGE'
              ? MovementType.EXCHANGE_IN
              : MovementType.RETURN_IN,
          qtyChange: item.pcs,
          unitCost: originalLine?.costSnapshot ?? stock.avgUnitCost,
          referenceType: data.type,
          referenceId: saleReturn.id,
          createdById: user.id,
        },
      });
    }

    for (const item of normalizedReplacementItems) {
      const stock = await tx.branchStock.findUnique({
        where: {
          branchId_variantId: {
            branchId: user.branchId,
            variantId: item.variantId,
          },
        },
      });
      if (!stock || stock.currentPcs < item.pcs) {
        fail('Insufficient replacement stock');
      }
      await tx.branchStock.update({
        where: { id: stock.id },
        data: { currentPcs: { decrement: item.pcs } },
      });
      await tx.stockMovement.create({
        data: {
          branchId: user.branchId,
          variantId: item.variantId,
          movementType: MovementType.EXCHANGE_OUT,
          qtyChange: -item.pcs,
          unitCost: stock.avgUnitCost,
          referenceType: 'EXCHANGE',
          referenceId: saleReturn.id,
          createdById: user.id,
        },
      });
    }

    if (diff.gt(0)) {
      await tx.salePayment.create({
        data: {
          saleId: sale.id,
          paymentDate: returnDate,
          method: data.method!,
          amount: diff,
          paymentType: PaymentType.CREDIT_SETTLEMENT,
          note: 'Exchange top-up',
          recordedById: user.id,
        },
      });
      await postLedgerEntry(tx, user.id, user.branchId, {
        entryDate: returnDate,
        account: data.method!,
        amount: diff,
        direction: 'IN',
        sourceType: LedgerSource.SALE_PAYMENT,
        referenceId: saleReturn.id,
        subject: `Exchange top-up ${sale.invoiceNo}`,
      });
      await tx.sale.update({
        where: { id: sale.id },
        data: { paidAmount: { increment: diff } },
      });
    }

    if (refundAmount.gt(0)) {
      await postLedgerEntry(tx, user.id, user.branchId, {
        entryDate: returnDate,
        account: data.method!,
        amount: refundAmount,
        direction: 'OUT',
        sourceType: LedgerSource.SALE_REFUND,
        referenceId: saleReturn.id,
        subject: `Refund ${sale.invoiceNo}`,
      });
    }

    if (data.type === 'REFUND' && previousRefunds.add(refundAmount).gte(sale.paidAmount) && sale.balanceDue.lte(0)) {
      await tx.sale.update({
        where: { id: sale.id },
        data: { paymentStatus: PaymentStatus.REFUNDED },
      });
    }

    await logSystemEvent(tx, {
      branchId: user.branchId,
      actorUserId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: data.type === 'EXCHANGE' ? 'SALE_EXCHANGED' : 'SALE_REFUNDED',
      entityType: 'SALE_RETURN',
      entityId: saleReturn.id,
      summary: `${data.type} processed for ${sale.invoiceNo}`,
      metadata: {
        invoiceNo: sale.invoiceNo,
        returnedItems: normalizedReturnedItems,
        replacementItems: normalizedReplacementItems,
        priceDifference: diff.toString(),
        refundAmount: refundAmount.toString(),
      },
    });
  }, TX_OPTIONS);

    revalidateSalesViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}

/**
 * Owner-only safe deletion for accidental/test sales inside an open period.
 * Atomically restores inventory, cleans up stock movements and wallet ledger
 * entries, recalculates running balances, and writes an immutable audit log.
 */
export async function deleteSale(saleId: string): Promise<SalesActionResult> {
  const user = await requireOwner();
  try {
    assertOwner(user);
    const id = z.string().uuid().parse(saleId);

    await prisma.$transaction(async (tx) => {
      const sale = await tx.sale.findFirst({
        where: { id, branchId: user.branchId },
        include: {
          items: true,
          payments: true,
          returns: { select: { id: true } },
        },
      });
      if (!sale) fail('Sale not found');
      if (sale.returns.length > 0) {
        fail('Cannot delete a sale that already has exchanges or refunds');
      }

      await assertOpenPeriod(tx, user.branchId, sale.saleDate);
      for (const payment of sale.payments) {
        await assertOpenPeriod(tx, user.branchId, payment.paymentDate);
      }

      // Restore deducted stock unless the order was already cancelled/returned.
      if (sale.deliveryStatus !== DeliveryStatus.CANCELLED_RETURNED) {
        const qtyByVariant = new Map<string, number>();
        for (const item of sale.items) {
          qtyByVariant.set(
            item.variantId,
            (qtyByVariant.get(item.variantId) ?? 0) + item.pcs,
          );
        }
        for (const [variantId, pcs] of qtyByVariant) {
          await tx.branchStock.updateMany({
            where: { branchId: user.branchId, variantId },
            data: { currentPcs: { increment: pcs } },
          });
        }
      }

      await tx.stockMovement.deleteMany({
        where: {
          branchId: user.branchId,
          referenceId: sale.id,
          referenceType: { in: ['SALE', 'ORDER_DELIVERY_RETURN'] },
        },
      });

      const ledgerRows = await tx.paymentLedger.findMany({
        where: {
          branchId: user.branchId,
          referenceId: sale.id,
          sourceType: { in: [LedgerSource.SALE, LedgerSource.SALE_PAYMENT] },
        },
        select: { id: true, account: true },
      });
      const affectedAccounts = Array.from(
        new Set(ledgerRows.map((row) => row.account)),
      );

      if (ledgerRows.length > 0) {
        await tx.paymentLedger.deleteMany({
          where: { id: { in: ledgerRows.map((row) => row.id) } },
        });
        for (const account of affectedAccounts) {
          await recalculateAccountBalances(tx, user.branchId, account);
        }
      }

      await tx.salePayment.deleteMany({ where: { saleId: sale.id } });
      await tx.saleItem.deleteMany({ where: { saleId: sale.id } });
      await tx.sale.delete({ where: { id: sale.id } });

      await logSystemEvent(tx, {
        branchId: user.branchId,
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'SALE_DELETED',
        entityType: 'SALE',
        entityId: sale.id,
        summary: `Deleted sale ${sale.invoiceNo} (${sale.grandTotal.toString()} MMK) and restored stock & wallets`,
        metadata: {
          invoiceNo: sale.invoiceNo,
          grandTotal: sale.grandTotal.toString(),
          paidAmount: sale.paidAmount.toString(),
          restoredItems: sale.items.length,
          affectedAccounts,
        },
      });
    }, TX_OPTIONS);

    revalidateSalesViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}
