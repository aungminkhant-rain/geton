'use server';

import { z } from 'zod';
import { MovementType, Prisma } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { assertOwner, requireOwner, requireUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { generateItemCode } from '@/lib/item-code';
import { weightedAverageCost } from '@/lib/accounting';
import { logSystemEvent } from '@/lib/audit';
import {
  assertOpenPeriod,
  getStoreTodayUtc,
  withUniqueRetry,
} from '@/lib/ledger';

const productSchema = z.object({
  nameEn: z.string().trim().min(1).max(180),
  nameMm: z.string().trim().min(1).max(180),
  categoryId: z.string().uuid(),
  defaultCost: z.coerce.number().nonnegative().finite(),
  defaultSellPrice: z.coerce.number().nonnegative().finite(),
  isActive: z.boolean(),
  isSet: z.boolean(),
  splitTopProductId: z.string().uuid().nullable(),
  splitPantProductId: z.string().uuid().nullable(),
  initialColorIds: z.array(z.string().uuid()).optional(),
  initialSizes: z
    .array(
      z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z0-9]+$/),
    )
    .optional(),
  initialStockPerVariant: z.coerce.number().int().nonnegative().optional(),
});

const colorSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{3,4}$/, 'Color code must be 3-4 uppercase letters/digits'),
  nameEn: z.string().trim().min(1).max(80),
  nameMm: z.string().trim().min(1).max(80),
  hexCode: z
    .string()
    .trim()
    .regex(/^#[0-9A-F]{6}$/i, 'Hex code must be #RRGGBB')
    .nullable(),
});

const variantSchema = z.object({
  productId: z.string().uuid(),
  colorIds: z.array(z.string().uuid()).min(1),
  sizes: z
    .array(
      z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z0-9]+$/),
    )
    .min(1),
  initialStockPerVariant: z.coerce.number().int().nonnegative().optional(),
});

const adjustmentSchema = z.object({
  variantId: z.string().uuid(),
  movementType: z.enum(['RESTOCK', 'ADJUSTMENT', 'DAMAGED']),
  qtyChange: z.coerce.number().int().nonnegative(),
  unitCost: z.coerce.number().nonnegative().finite().nullable(),
  note: z.string().trim().max(500),
});

function fail(message: string): never {
  throw new Error(message);
}

function revalidateStockViews(): void {
  for (const locale of ['en', 'mm'] as const) {
    revalidatePath(`/${locale}/stock`);
    revalidatePath(`/${locale}/pos`);
    revalidatePath(`/${locale}/owner/dashboard`);
    revalidatePath(`/${locale}/owner/closing`);
    revalidatePath(`/${locale}/owner/reports`);
    revalidatePath(`/${locale}/owner/logs`);
  }
}

export async function createProduct(
  input: z.input<typeof productSchema>,
): Promise<{ productId: string; variantsCreated: number }> {
  const user = await requireOwner();
  assertOwner(user);
  const data = productSchema.parse(input);
  const openingQty = data.initialStockPerVariant ?? 0;

  const created = await withUniqueRetry(() =>
    prisma.$transaction(async (tx) => {
      if (openingQty > 0) {
        await assertOpenPeriod(tx, user.branchId, getStoreTodayUtc());
      }

      const category = await tx.category.findUnique({
        where: { id: data.categoryId },
      });
      if (!category) fail('Category not found');

      const last = await tx.product.aggregate({
        where: { categoryId: data.categoryId },
        _max: { seqNumber: true },
      });
      const seqNumber = (last._max.seqNumber ?? 0) + 1;
      if (seqNumber > 999) {
        fail('Category product sequence limit (999) reached');
      }

      const defaultCost = new Prisma.Decimal(data.defaultCost);
      const product = await tx.product.create({
        data: {
          categoryId: data.categoryId,
          seqNumber,
          nameEn: data.nameEn,
          nameMm: data.nameMm,
          defaultCost,
          defaultSellPrice: new Prisma.Decimal(data.defaultSellPrice),
          isActive: data.isActive,
          isSet: data.isSet,
          splitTopProductId: data.isSet ? data.splitTopProductId : null,
          splitPantProductId: data.isSet ? data.splitPantProductId : null,
        },
      });

      const colorIds = Array.from(new Set(data.initialColorIds ?? []));
      const sizes = Array.from(new Set(data.initialSizes ?? []));
      const codes: string[] = [];

      if (colorIds.length > 0 && sizes.length > 0) {
        const colors = await tx.color.findMany({
          where: { id: { in: colorIds } },
        });
        const colorMap = new Map(colors.map((c) => [c.id, c]));

        for (const colorId of colorIds) {
          const color = colorMap.get(colorId);
          if (!color) fail('Color not found');

          for (const size of sizes) {
            const itemCode = generateItemCode({
              categoryCode: category.code as Parameters<
                typeof generateItemCode
              >[0]['categoryCode'],
              sequence: seqNumber,
              colorCode: color.code,
              size,
            });
            const variant = await tx.productVariant.create({
              data: { productId: product.id, colorId, size, itemCode },
            });
            await tx.branchStock.create({
              data: {
                branchId: user.branchId,
                variantId: variant.id,
                currentPcs: openingQty,
                avgUnitCost: defaultCost,
              },
            });
            if (openingQty > 0) {
              await tx.stockMovement.create({
                data: {
                  branchId: user.branchId,
                  variantId: variant.id,
                  movementType: MovementType.OPENING,
                  qtyChange: openingQty,
                  unitCost: defaultCost,
                  referenceType: 'OPENING_STOCK',
                  referenceId: product.id,
                  note: 'Initial opening stock',
                  createdById: user.id,
                },
              });
            }
            codes.push(itemCode);
          }
        }
      }

      await logSystemEvent(tx, {
        branchId: user.branchId,
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'PRODUCT_CREATED',
        entityType: 'PRODUCT',
        entityId: product.id,
        summary:
          codes.length > 0
            ? `Created product ${product.nameEn} with ${codes.length} variants${openingQty > 0 ? ` (${openingQty} pcs each)` : ''}`
            : `Created product ${product.nameEn}`,
        metadata: {
          seqNumber,
          categoryCode: category.code,
          variantsCreated: codes.length,
          openingQtyPerVariant: openingQty,
          itemCodes: codes,
        },
      });

      return { productId: product.id, variantsCreated: codes.length };
    }),
  );

  revalidateStockViews();
  return created;
}

export async function updateProduct(
  productId: string,
  input: z.input<typeof productSchema>,
): Promise<void> {
  const user = await requireOwner();
  assertOwner(user);
  const id = z.string().uuid().parse(productId);
  const data = productSchema.parse(input);

  if (data.splitTopProductId === id || data.splitPantProductId === id) {
    fail('A product cannot split into itself');
  }

  await prisma.$transaction(async (tx) => {
    const existing = await tx.product.findUnique({
      where: { id },
      include: { _count: { select: { variants: true } } },
    });
    if (!existing) fail('Product not found');

    let nextSeqNumber = existing.seqNumber;
    if (data.categoryId !== existing.categoryId) {
      if (existing._count.variants > 0) {
        fail('Cannot change category after variants have been generated');
      }
      const last = await tx.product.aggregate({
        where: { categoryId: data.categoryId },
        _max: { seqNumber: true },
      });
      nextSeqNumber = (last._max.seqNumber ?? 0) + 1;
    }

    const product = await tx.product.update({
      where: { id },
      data: {
        categoryId: data.categoryId,
        seqNumber: nextSeqNumber,
        nameEn: data.nameEn,
        nameMm: data.nameMm,
        defaultCost: new Prisma.Decimal(data.defaultCost),
        defaultSellPrice: new Prisma.Decimal(data.defaultSellPrice),
        isActive: data.isActive,
        isSet: data.isSet,
        splitTopProductId: data.isSet ? data.splitTopProductId : null,
        splitPantProductId: data.isSet ? data.splitPantProductId : null,
      },
    });

    await tx.branchStock.updateMany({
      where: { variant: { productId: id }, currentPcs: 0 },
      data: { avgUnitCost: new Prisma.Decimal(data.defaultCost) },
    });

    await logSystemEvent(tx, {
      branchId: user.branchId,
      actorUserId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'PRODUCT_UPDATED',
      entityType: 'PRODUCT',
      entityId: product.id,
      summary: `Updated product ${product.nameEn}`,
    });
  });

  revalidateStockViews();
}

export async function createColor(
  input: z.input<typeof colorSchema>,
): Promise<void> {
  const user = await requireOwner();
  assertOwner(user);
  const data = colorSchema.parse(input);

  await prisma.$transaction(async (tx) => {
    const existing = await tx.color.findUnique({
      where: { code: data.code },
      select: { id: true },
    });
    if (existing) fail('A color with this code already exists');

    const color = await tx.color.create({
      data: {
        code: data.code,
        nameEn: data.nameEn,
        nameMm: data.nameMm,
        hexCode: data.hexCode,
      },
    });

    await logSystemEvent(tx, {
      branchId: user.branchId,
      actorUserId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'COLOR_CREATED',
      entityType: 'COLOR',
      entityId: color.id,
      summary: `Created color ${color.code}`,
    });
  });

  revalidateStockViews();
}

export async function generateVariants(
  input: z.input<typeof variantSchema>,
): Promise<number> {
  const user = await requireOwner();
  assertOwner(user);
  const data = variantSchema.parse(input);
  const openingQty = data.initialStockPerVariant ?? 0;

  const created = await prisma.$transaction(async (tx) => {
    if (openingQty > 0) {
      await assertOpenPeriod(tx, user.branchId, getStoreTodayUtc());
    }

    const product = await tx.product.findUnique({
      where: { id: data.productId },
      include: { category: true },
    });
    if (!product) fail('Product not found');

    await tx.branchStock.updateMany({
      where: {
        branchId: user.branchId,
        variant: { productId: product.id },
        currentPcs: 0,
      },
      data: { avgUnitCost: product.defaultCost },
    });

    let count = 0;
    const codes: string[] = [];
    for (const colorId of Array.from(new Set(data.colorIds))) {
      const color = await tx.color.findUnique({ where: { id: colorId } });
      if (!color) fail('Color not found');

      for (const size of Array.from(new Set(data.sizes))) {
        const itemCode = generateItemCode({
          categoryCode: product.category.code as Parameters<
            typeof generateItemCode
          >[0]['categoryCode'],
          sequence: product.seqNumber,
          colorCode: color.code,
          size,
        });

        let variant = await tx.productVariant.findUnique({
          where: { itemCode },
        });
        let createdRow = false;

        if (!variant) {
          variant = await tx.productVariant.create({
            data: { productId: product.id, colorId, size, itemCode },
          });
          createdRow = true;
        }

        const existingStock = await tx.branchStock.findUnique({
          where: {
            branchId_variantId: {
              branchId: user.branchId,
              variantId: variant.id,
            },
          },
          select: { id: true },
        });

        if (!existingStock) {
          await tx.branchStock.create({
            data: {
              branchId: user.branchId,
              variantId: variant.id,
              currentPcs: openingQty,
              avgUnitCost: product.defaultCost,
            },
          });
          if (openingQty > 0) {
            await tx.stockMovement.create({
              data: {
                branchId: user.branchId,
                variantId: variant.id,
                movementType: MovementType.OPENING,
                qtyChange: openingQty,
                unitCost: product.defaultCost,
                referenceType: 'OPENING_STOCK',
                referenceId: product.id,
                note: 'Initial opening stock',
                createdById: user.id,
              },
            });
          }
          createdRow = true;
        }

        if (createdRow) {
          codes.push(itemCode);
          count += 1;
        }
      }
    }

    await logSystemEvent(tx, {
      branchId: user.branchId,
      actorUserId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'VARIANTS_GENERATED',
      entityType: 'VARIANT',
      entityId: product.id,
      summary: `Generated ${count} variants for ${product.nameEn}`,
      metadata: { itemCodes: codes, openingQtyPerVariant: openingQty },
    });
    return count;
  });

  revalidateStockViews();
  return created;
}

export async function adjustStock(
  input: z.input<typeof adjustmentSchema>,
): Promise<void> {
  const user = await requireOwner();
  assertOwner(user);
  const parsed = adjustmentSchema.parse(input);
  if (parsed.movementType === 'RESTOCK' && parsed.qtyChange <= 0) {
    fail('Restock quantity must be positive');
  }
  if (parsed.movementType === 'DAMAGED' && parsed.qtyChange <= 0) {
    fail('Damaged quantity must be positive');
  }
  if (parsed.movementType === 'RESTOCK' && parsed.unitCost === null) {
    fail('Unit cost is required for restock');
  }

  await prisma.$transaction(async (tx) => {
    await assertOpenPeriod(tx, user.branchId, getStoreTodayUtc());

    const stock = await tx.branchStock.findUnique({
      where: {
        branchId_variantId: {
          branchId: user.branchId,
          variantId: parsed.variantId,
        },
      },
      include: { variant: { include: { product: true } } },
    });
    if (!stock) fail('Stock record not found');

    const delta =
      parsed.movementType === 'ADJUSTMENT'
        ? parsed.qtyChange - stock.currentPcs
        : parsed.movementType === 'DAMAGED'
          ? -Math.abs(parsed.qtyChange)
          : parsed.qtyChange;

    if (delta === 0) fail('Quantity is unchanged');

    const nextPcs = stock.currentPcs + delta;
    if (nextPcs < 0) fail('Stock cannot become negative');

    const fallbackCost =
      stock.avgUnitCost.isZero() && stock.variant.product.defaultCost.gt(0)
        ? stock.variant.product.defaultCost
        : stock.avgUnitCost;

    const unitCost =
      parsed.unitCost === null
        ? fallbackCost
        : new Prisma.Decimal(parsed.unitCost);

    const nextAvg =
      parsed.movementType === 'RESTOCK'
        ? weightedAverageCost(stock.currentPcs, stock.avgUnitCost, delta, unitCost)
        : parsed.movementType === 'ADJUSTMENT' && delta > 0 && stock.avgUnitCost.isZero()
          ? fallbackCost
          : stock.avgUnitCost;

    await tx.branchStock.update({
      where: { id: stock.id },
      data: { currentPcs: nextPcs, avgUnitCost: nextAvg },
    });
    await tx.stockMovement.create({
      data: {
        branchId: user.branchId,
        variantId: parsed.variantId,
        movementType: parsed.movementType,
        qtyChange: delta,
        unitCost,
        referenceType: 'MANUAL_STOCK',
        note: parsed.note || null,
        createdById: user.id,
      },
    });
    await logSystemEvent(tx, {
      branchId: user.branchId,
      actorUserId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'STOCK_ADJUSTED',
      entityType: 'STOCK',
      entityId: parsed.variantId,
      summary: `Adjusted ${stock.variant.itemCode} by ${delta} pcs (now ${nextPcs})`,
      metadata: {
        movementType: parsed.movementType,
        previousPcs: stock.currentPcs,
        nextPcs,
        note: parsed.note,
      },
    });
  });

  revalidateStockViews();
}

export async function getMovements(
  variantId: string,
): Promise<
  Array<{
    id: string;
    movementType: string;
    qtyChange: number;
    unitCost?: string;
    note: string | null;
    createdAt: string;
  }>
> {
  const user = await requireUser();
  const id = z.string().uuid().parse(variantId);
  const rows = await prisma.stockMovement.findMany({
    where: { branchId: user.branchId, variantId: id },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });
  return rows.map((row) => ({
    id: row.id,
    movementType: row.movementType,
    qtyChange: row.qtyChange,
    ...(user.role === 'OWNER' ? { unitCost: row.unitCost.toString() } : {}),
    note: row.note,
    createdAt: row.createdAt.toISOString(),
  }));
}
