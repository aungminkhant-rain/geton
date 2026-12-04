'use server';

import { z } from 'zod';
import { LedgerSource, Prisma, PurchaseStatus } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { assertOwner, requireOwner } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { lineTotal, weightedAverageCost } from '@/lib/accounting';
import { logSystemEvent } from '@/lib/audit';
import {
  assertOpenPeriod,
  postLedgerEntry,
  toUtcDateOnly,
  withUniqueRetry,
} from '@/lib/ledger';

const method = z.enum(['KBZPAY', 'AYAPAY', 'CASH']);

const supplierSchema = z.object({
  name: z.string().trim().min(1).max(160),
  phone: z.string().trim().max(40).optional(),
  address: z.string().trim().max(500).optional(),
  note: z.string().trim().max(500).optional(),
});

const updateSupplierSchema = supplierSchema.extend({
  supplierId: z.string().uuid(),
});

const itemSchema = z.object({
  variantId: z.string().uuid(),
  pcs: z.coerce.number().int().positive(),
  unitCost: z.coerce.number().nonnegative().finite(),
});

const purchaseSchema = z
  .object({
    supplierId: z.string().uuid(),
    poDate: z.coerce.date(),
    items: z.array(itemSchema).min(1),
    initialPayment: z.coerce.number().nonnegative().finite(),
    paymentMethod: method.optional(),
    note: z.string().trim().max(500).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.initialPayment > 0 && !value.paymentMethod) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['paymentMethod'],
        message: 'Payment method is required',
      });
    }
  });

const paymentSchema = z.object({
  purchaseOrderId: z.string().uuid(),
  paymentDate: z.coerce.date(),
  amount: z.coerce.number().positive().finite(),
  method,
  note: z.string().trim().max(240).optional(),
});

const TX_OPTIONS = { maxWait: 10_000, timeout: 20_000 } as const;

function fail(message: string): never {
  throw new Error(message);
}

function poPrefix(date: Date): string {
  return `PO-${date.toISOString().slice(0, 10).replaceAll('-', '')}-`;
}

async function nextPoNo(tx: Prisma.TransactionClient, date: Date): Promise<string> {
  const prefix = poPrefix(date);
  // poNo is globally unique across all branches.
  const latest = await tx.purchaseOrder.findFirst({
    where: { poNo: { startsWith: prefix } },
    orderBy: { poNo: 'desc' },
    select: { poNo: true },
  });
  const suffix = latest ? Number(latest.poNo.slice(prefix.length)) : 0;
  const next = Number.isFinite(suffix) ? suffix + 1 : 1;
  return `${prefix}${String(next).padStart(4, '0')}`;
}

function revalidateSupplierViews(): void {
  for (const locale of ['en', 'mm'] as const) {
    revalidatePath(`/${locale}/owner/suppliers`);
    revalidatePath(`/${locale}/owner/ledger`);
    revalidatePath(`/${locale}/owner/dashboard`);
    revalidatePath(`/${locale}/owner/closing`);
    revalidatePath(`/${locale}/owner/reports`);
    revalidatePath(`/${locale}/owner/logs`);
    revalidatePath(`/${locale}/stock`);
    revalidatePath(`/${locale}/pos`);
  }
}

export async function createSupplier(
  input: z.input<typeof supplierSchema>,
): Promise<void> {
  const user = await requireOwner();
  assertOwner(user);
  const data = supplierSchema.parse(input);

  await prisma.$transaction(async (tx) => {
    const supplier = await tx.supplier.create({
      data: {
        name: data.name,
        phone: data.phone || null,
        address: data.address || null,
        note: data.note || null,
      },
    });
    await logSystemEvent(tx, {
      branchId: user.branchId,
      actorUserId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'SUPPLIER_CREATED',
      entityType: 'SUPPLIER',
      entityId: supplier.id,
      summary: `Created supplier ${supplier.name}`,
    });
  });

  revalidateSupplierViews();
}

export async function updateSupplier(
  input: z.input<typeof updateSupplierSchema>,
): Promise<void> {
  const user = await requireOwner();
  assertOwner(user);
  const data = updateSupplierSchema.parse(input);

  await prisma.$transaction(async (tx) => {
    const supplier = await tx.supplier.update({
      where: { id: data.supplierId },
      data: {
        name: data.name,
        phone: data.phone || null,
        address: data.address || null,
        note: data.note || null,
      },
    });
    await logSystemEvent(tx, {
      branchId: user.branchId,
      actorUserId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'SUPPLIER_UPDATED',
      entityType: 'SUPPLIER',
      entityId: supplier.id,
      summary: `Updated supplier ${supplier.name}`,
    });
  }, TX_OPTIONS);

  revalidateSupplierViews();
}

export async function deleteSupplier(
  supplierId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await requireOwner();
  try {
    assertOwner(user);
    const id = z.string().uuid().parse(supplierId);

    await prisma.$transaction(async (tx) => {
      const supplier = await tx.supplier.findUnique({
        where: { id },
        include: { _count: { select: { purchaseOrders: true } } },
      });
      if (!supplier) fail('Supplier not found');
      if (supplier._count.purchaseOrders > 0) {
        fail('Cannot delete a supplier with purchase orders');
      }

      await tx.supplier.delete({ where: { id } });

      await logSystemEvent(tx, {
        branchId: user.branchId,
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'SUPPLIER_DELETED',
        entityType: 'SUPPLIER',
        entityId: id,
        summary: `Deleted supplier ${supplier.name}`,
      });
    }, TX_OPTIONS);

    revalidateSupplierViews();
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : 'Unable to delete supplier',
    };
  }
}

export async function createPurchaseOrder(
  input: z.input<typeof purchaseSchema>,
): Promise<void> {
  const user = await requireOwner();
  assertOwner(user);
  const data = purchaseSchema.parse(input);
  const poDate = toUtcDateOnly(data.poDate);

  await withUniqueRetry(() =>
    prisma.$transaction(async (tx) => {
      await assertOpenPeriod(tx, user.branchId, poDate);

      const supplier = await tx.supplier.findUnique({
        where: { id: data.supplierId },
      });
      if (!supplier) fail('Supplier not found');

      const variantIds = Array.from(new Set(data.items.map((item) => item.variantId)));
      const variants = await tx.productVariant.findMany({
        where: { id: { in: variantIds } },
        include: { product: true },
      });
      const map = new Map(variants.map((v) => [v.id, v]));

      const total = data.items.reduce(
        (sum, item) => sum.add(lineTotal(item.pcs, item.unitCost)),
        new Prisma.Decimal(0),
      );
      const initial = new Prisma.Decimal(data.initialPayment);
      if (initial.gt(total)) {
        fail('Initial payment cannot exceed total amount');
      }

      const balance = total.sub(initial);
      const status: PurchaseStatus = balance.eq(0)
        ? 'PAID'
        : initial.gt(0)
          ? 'PARTIAL'
          : 'UNPAID';

      const po = await tx.purchaseOrder.create({
        data: {
          poNo: await nextPoNo(tx, poDate),
          branchId: user.branchId,
          supplierId: data.supplierId,
          poDate,
          totalAmount: total,
          paidAmount: initial,
          balanceDue: balance,
          status,
          note: data.note || null,
          createdById: user.id,
        },
      });

      for (const item of data.items) {
        const variant = map.get(item.variantId);
        if (!variant) fail('Product variant not found');
        const line = lineTotal(item.pcs, item.unitCost);
        await tx.purchaseOrderItem.create({
          data: {
            poId: po.id,
            variantId: item.variantId,
            pcs: item.pcs,
            unitCost: new Prisma.Decimal(item.unitCost),
            lineTotal: line,
          },
        });

        const existing = await tx.branchStock.findUnique({
          where: {
            branchId_variantId: {
              branchId: user.branchId,
              variantId: item.variantId,
            },
          },
        });
        const stock =
          existing ??
          (await tx.branchStock.create({
            data: { branchId: user.branchId, variantId: item.variantId },
          }));

        const average = weightedAverageCost(
          stock.currentPcs,
          stock.avgUnitCost,
          item.pcs,
          item.unitCost,
        );
        await tx.branchStock.update({
          where: { id: stock.id },
          data: {
            currentPcs: { increment: item.pcs },
            avgUnitCost: average,
          },
        });
        await tx.stockMovement.create({
          data: {
            branchId: user.branchId,
            variantId: item.variantId,
            movementType: 'RESTOCK',
            qtyChange: item.pcs,
            unitCost: new Prisma.Decimal(item.unitCost),
            referenceType: 'PURCHASE_ORDER',
            referenceId: po.id,
            createdById: user.id,
          },
        });
      }

      if (initial.gt(0)) {
        const payment = await tx.supplierPayment.create({
          data: {
            poId: po.id,
            paymentDate: poDate,
            method: data.paymentMethod!,
            amount: initial,
            note: data.note || null,
            createdById: user.id,
          },
        });
        await postLedgerEntry(tx, user.id, user.branchId, {
          entryDate: poDate,
          account: data.paymentMethod!,
          amount: initial,
          direction: 'OUT',
          sourceType: LedgerSource.SUPPLIER_PAYMENT,
          referenceId: payment.id,
          subject: `Supplier payment ${supplier.name} ${po.poNo}`,
        });
      }

      await logSystemEvent(tx, {
        branchId: user.branchId,
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'PURCHASE_ORDER_CREATED',
        entityType: 'PURCHASE_ORDER',
        entityId: po.id,
        summary: `Created ${po.poNo} for ${supplier.name}`,
        metadata: {
          supplierName: supplier.name,
          itemCount: data.items.length,
          totalPcs: data.items.reduce((sum, item) => sum + item.pcs, 0),
          totalAmount: total.toString(),
          initialPayment: initial.toString(),
          balanceDue: balance.toString(),
        },
      });
    }, TX_OPTIONS),
  );

  revalidateSupplierViews();
}

export async function recordSupplierPayment(
  input: z.input<typeof paymentSchema>,
): Promise<void> {
  const user = await requireOwner();
  assertOwner(user);
  const data = paymentSchema.parse(input);
  const paymentDate = toUtcDateOnly(data.paymentDate);

  await prisma.$transaction(async (tx) => {
    await assertOpenPeriod(tx, user.branchId, paymentDate);

    const po = await tx.purchaseOrder.findFirst({
      where: { id: data.purchaseOrderId, branchId: user.branchId },
      include: { supplier: true },
    });
    if (!po) fail('Purchase order not found');

    const amount = new Prisma.Decimal(data.amount);
    if (amount.gt(po.balanceDue)) fail('Payment exceeds balance due');

    const payment = await tx.supplierPayment.create({
      data: {
        poId: po.id,
        paymentDate,
        method: data.method,
        amount,
        note: data.note || null,
        createdById: user.id,
      },
    });
    const balance = po.balanceDue.sub(amount);
    await tx.purchaseOrder.update({
      where: { id: po.id },
      data: {
        paidAmount: po.paidAmount.add(amount),
        balanceDue: balance,
        status: balance.eq(0) ? 'PAID' : 'PARTIAL',
      },
    });
    await postLedgerEntry(tx, user.id, user.branchId, {
      entryDate: paymentDate,
      account: data.method,
      amount,
      direction: 'OUT',
      sourceType: LedgerSource.SUPPLIER_PAYMENT,
      referenceId: payment.id,
      subject: `Supplier payment ${po.supplier.name} ${po.poNo}`,
    });
    await logSystemEvent(tx, {
      branchId: user.branchId,
      actorUserId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'SUPPLIER_PAYMENT_RECORDED',
      entityType: 'PURCHASE_ORDER',
      entityId: po.id,
      summary: `Recorded supplier payment for ${po.poNo}`,
      metadata: {
        poNo: po.poNo,
        amount: amount.toString(),
        method: data.method,
        remainingBalance: balance.toString(),
      },
    });
  });

  revalidateSupplierViews();
}
