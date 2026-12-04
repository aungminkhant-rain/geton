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

export type SupplierActionResult = { ok: true } | { ok: false; error: string };

function formatError(error: unknown): string {
  if (error instanceof z.ZodError) {
    return error.issues[0]?.message ?? 'Invalid input values.';
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') return 'A duplicate record already exists.';
    if (error.code === 'P2025') return 'Record not found.';
    if (error.code === 'P2028') return 'Request timed out. Please try again.';
  }
  if (error instanceof Error && error.message) return error.message;
  return 'Unable to complete supplier action. Please try again.';
}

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
): Promise<SupplierActionResult> {
  const user = await requireOwner();
  try {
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
    }, TX_OPTIONS);

    revalidateSupplierViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}

export async function updateSupplier(
  input: z.input<typeof updateSupplierSchema>,
): Promise<SupplierActionResult> {
  const user = await requireOwner();
  try {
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
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}

export async function deleteSupplier(
  supplierId: string,
): Promise<SupplierActionResult> {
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
    return { ok: false, error: formatError(error) };
  }
}

export async function createPurchaseOrder(
  input: z.input<typeof purchaseSchema>,
): Promise<SupplierActionResult> {
  const user = await requireOwner();
  try {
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
        const [variants, existingStocks] = await Promise.all([
          tx.productVariant.findMany({
            where: { id: { in: variantIds } },
            select: { id: true },
          }),
          tx.branchStock.findMany({
            where: { branchId: user.branchId, variantId: { in: variantIds } },
          }),
        ]);
        const variantSet = new Set(variants.map((v) => v.id));
        const stockMap = new Map(existingStocks.map((s) => [s.variantId, s]));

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

        const poItemRows: Prisma.PurchaseOrderItemCreateManyInput[] = [];
        const movementRows: Prisma.StockMovementCreateManyInput[] = [];

        for (const item of data.items) {
          if (!variantSet.has(item.variantId)) fail('Product variant not found');
          const unitCostDec = new Prisma.Decimal(item.unitCost);
          const line = lineTotal(item.pcs, unitCostDec);

          poItemRows.push({
            poId: po.id,
            variantId: item.variantId,
            pcs: item.pcs,
            unitCost: unitCostDec,
            lineTotal: line,
          });

          let stock = stockMap.get(item.variantId);
          if (!stock) {
            stock = await tx.branchStock.create({
              data: { branchId: user.branchId, variantId: item.variantId },
            });
          }

          const average = weightedAverageCost(
            stock.currentPcs,
            stock.avgUnitCost,
            item.pcs,
            unitCostDec,
          );
          const nextPcs = stock.currentPcs + item.pcs;
          stock = { ...stock, currentPcs: nextPcs, avgUnitCost: average };
          stockMap.set(item.variantId, stock);

          await tx.branchStock.update({
            where: { id: stock.id },
            data: {
              currentPcs: nextPcs,
              avgUnitCost: average,
            },
          });

          movementRows.push({
            branchId: user.branchId,
            variantId: item.variantId,
            movementType: 'RESTOCK',
            qtyChange: item.pcs,
            unitCost: unitCostDec,
            referenceType: 'PURCHASE_ORDER',
            referenceId: po.id,
            createdById: user.id,
          });
        }

        await tx.purchaseOrderItem.createMany({ data: poItemRows });
        await tx.stockMovement.createMany({ data: movementRows });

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
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}

export async function recordSupplierPayment(
  input: z.input<typeof paymentSchema>,
): Promise<SupplierActionResult> {
  const user = await requireOwner();
  try {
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
    }, TX_OPTIONS);

    revalidateSupplierViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}
