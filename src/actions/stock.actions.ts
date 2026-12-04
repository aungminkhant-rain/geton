'use server';

import { randomUUID } from 'node:crypto';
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

const TX_OPTIONS = { maxWait: 10_000, timeout: 20_000 } as const;

export type ActionResult<T = void> =
  | { ok: true; data?: T }
  | { ok: false; error: string };

function formatActionError(error: unknown): string {
  if (error instanceof z.ZodError) {
    const first = error.issues[0];
    if (first) {
      const path = first.path.length > 0 ? `${first.path.join('.')}: ` : '';
      return `${path}${first.message}`;
    }
    return 'Invalid input values. Please check your entries.';
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      return 'A record with the same code or unique value already exists.';
    }
    if (error.code === 'P2003') {
      return 'A referenced category, color, or product could not be found.';
    }
    if (error.code === 'P2025') {
      return 'The record to update was not found.';
    }
    if (error.code === 'P2028') {
      return 'Database request timed out. Please try again.';
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return 'Unable to save changes. Please try again.';
}

const productSchema = z.object({
  nameEn: z.string().trim().min(1, 'English name is required').max(180),
  nameMm: z.string().trim().min(1, 'Burmese name is required').max(180),
  categoryId: z.string().uuid('Please select a category'),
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
        .regex(/^[A-Z0-9]+$/, 'Sizes must use uppercase letters/digits only'),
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
  nameEn: z.string().trim().min(1, 'English name is required').max(80),
  nameMm: z.string().trim().min(1, 'Burmese name is required').max(80),
  hexCode: z
    .string()
    .trim()
    .regex(/^#[0-9A-F]{6}$/i, 'Hex code must be #RRGGBB')
    .nullable(),
});

const variantSchema = z.object({
  productId: z.string().uuid(),
  colorIds: z.array(z.string().uuid()).min(1, 'Select at least one color'),
  sizes: z
    .array(
      z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z0-9]+$/, 'Sizes must use uppercase letters/digits only'),
    )
    .min(1, 'Select at least one size'),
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
): Promise<ActionResult<{ productId: string; variantsCreated: number }>> {
  const user = await requireOwner();
  try {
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

          const variantRows: Prisma.ProductVariantCreateManyInput[] = [];
          const stockRows: Prisma.BranchStockCreateManyInput[] = [];
          const movementRows: Prisma.StockMovementCreateManyInput[] = [];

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
              const variantId = randomUUID();
              variantRows.push({
                id: variantId,
                productId: product.id,
                colorId,
                size,
                itemCode,
              });
              stockRows.push({
                branchId: user.branchId,
                variantId,
                currentPcs: openingQty,
                avgUnitCost: defaultCost,
              });
              if (openingQty > 0) {
                movementRows.push({
                  branchId: user.branchId,
                  variantId,
                  movementType: MovementType.OPENING,
                  qtyChange: openingQty,
                  unitCost: defaultCost,
                  referenceType: 'OPENING_STOCK',
                  referenceId: product.id,
                  note: 'Initial opening stock',
                  createdById: user.id,
                });
              }
              codes.push(itemCode);
            }
          }

          // Bulk inserts collapse 25–60 sequential round-trips into just 2–3 queries.
          if (variantRows.length > 0) {
            await tx.productVariant.createMany({ data: variantRows });
            await tx.branchStock.createMany({ data: stockRows });
            if (movementRows.length > 0) {
              await tx.stockMovement.createMany({ data: movementRows });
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
      }, TX_OPTIONS),
    );

    revalidateStockViews();
    return { ok: true, data: created };
  } catch (error) {
    return { ok: false, error: formatActionError(error) };
  }
}

export async function updateProduct(
  productId: string,
  input: z.input<typeof productSchema>,
): Promise<ActionResult> {
  const user = await requireOwner();
  try {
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
    }, TX_OPTIONS);

    revalidateStockViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatActionError(error) };
  }
}

export async function createColor(
  input: z.input<typeof colorSchema>,
): Promise<ActionResult> {
  const user = await requireOwner();
  try {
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
    }, TX_OPTIONS);

    revalidateStockViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatActionError(error) };
  }
}

export async function updateColor(
  colorId: string,
  input: z.input<typeof colorSchema>,
): Promise<ActionResult> {
  const user = await requireOwner();
  try {
    assertOwner(user);
    const id = z.string().uuid().parse(colorId);
    const data = colorSchema.parse(input);

    await prisma.$transaction(async (tx) => {
      const existing = await tx.color.findUnique({
        where: { id },
        include: { _count: { select: { variants: true } } },
      });
      if (!existing) fail('Color not found');

      if (data.code !== existing.code) {
        if (existing.code === 'STD') {
          fail('Cannot rename the default STD color code');
        }
        if (existing._count.variants > 0) {
          fail('Cannot change color code after variants use it');
        }
        const dup = await tx.color.findUnique({
          where: { code: data.code },
          select: { id: true },
        });
        if (dup) fail('A color with this code already exists');
      }

      const color = await tx.color.update({
        where: { id },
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
        action: 'COLOR_UPDATED',
        entityType: 'COLOR',
        entityId: color.id,
        summary: `Updated color ${color.code}`,
      });
    }, TX_OPTIONS);

    revalidateStockViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatActionError(error) };
  }
}

export async function deleteColor(colorId: string): Promise<ActionResult> {
  const user = await requireOwner();
  try {
    assertOwner(user);
    const id = z.string().uuid().parse(colorId);

    await prisma.$transaction(async (tx) => {
      const color = await tx.color.findUnique({
        where: { id },
        include: { _count: { select: { variants: true } } },
      });
      if (!color) fail('Color not found');
      if (color.code === 'STD') fail('Default STD color cannot be deleted');
      if (color._count.variants > 0) {
        fail('Cannot delete a color that is used by product variants');
      }

      await tx.color.delete({ where: { id } });

      await logSystemEvent(tx, {
        branchId: user.branchId,
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'COLOR_DELETED',
        entityType: 'COLOR',
        entityId: id,
        summary: `Deleted color ${color.code} (${color.nameEn})`,
      });
    }, TX_OPTIONS);

    revalidateStockViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatActionError(error) };
  }
}

export async function deleteProduct(productId: string): Promise<ActionResult> {
  const user = await requireOwner();
  try {
    assertOwner(user);
    const id = z.string().uuid().parse(productId);

    await prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({
        where: { id },
        include: {
          variants: { select: { id: true } },
          _count: {
            select: { splitTopSets: true, splitPantSets: true },
          },
        },
      });
      if (!product) fail('Product not found');
      if (
        product._count.splitTopSets > 0 ||
        product._count.splitPantSets > 0
      ) {
        fail('Unlink this product from Coat One-Set split targets first');
      }

      const variantIds = product.variants.map((v) => v.id);
      if (variantIds.length > 0) {
        const [saleCount, poCount, returnCount, positiveStock] =
          await Promise.all([
            tx.saleItem.count({ where: { variantId: { in: variantIds } } }),
            tx.purchaseOrderItem.count({
              where: { variantId: { in: variantIds } },
            }),
            tx.saleReturn.count({
              where: {
                OR: [
                  { returnedVariantId: { in: variantIds } },
                  { replacementVariantId: { in: variantIds } },
                ],
              },
            }),
            tx.branchStock.count({
              where: { variantId: { in: variantIds }, currentPcs: { gt: 0 } },
            }),
          ]);

        if (saleCount > 0 || poCount > 0 || returnCount > 0) {
          fail(
            'Cannot delete a product with sales, purchase orders, or returns. Deactivate it instead.',
          );
        }
        if (positiveStock > 0) {
          await assertOpenPeriod(tx, user.branchId, getStoreTodayUtc());
        }

        await tx.stockMovement.deleteMany({
          where: { variantId: { in: variantIds } },
        });
        await tx.branchStock.deleteMany({
          where: { variantId: { in: variantIds } },
        });
        await tx.productVariant.deleteMany({
          where: { id: { in: variantIds } },
        });
      }

      await tx.product.delete({ where: { id } });

      await logSystemEvent(tx, {
        branchId: user.branchId,
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'PRODUCT_DELETED',
        entityType: 'PRODUCT',
        entityId: id,
        summary: `Deleted product ${product.nameEn} (${variantIds.length} variants)`,
      });
    }, TX_OPTIONS);

    revalidateStockViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatActionError(error) };
  }
}

export async function deleteVariant(variantId: string): Promise<ActionResult> {
  const user = await requireOwner();
  try {
    assertOwner(user);
    const id = z.string().uuid().parse(variantId);

    await prisma.$transaction(async (tx) => {
      const variant = await tx.productVariant.findUnique({
        where: { id },
        select: { id: true, itemCode: true },
      });
      if (!variant) fail('Variant not found');

      const [saleCount, poCount, returnCount, positiveStock] =
        await Promise.all([
          tx.saleItem.count({ where: { variantId: id } }),
          tx.purchaseOrderItem.count({ where: { variantId: id } }),
          tx.saleReturn.count({
            where: {
              OR: [{ returnedVariantId: id }, { replacementVariantId: id }],
            },
          }),
          tx.branchStock.count({
            where: { variantId: id, currentPcs: { gt: 0 } },
          }),
        ]);

      if (saleCount > 0 || poCount > 0 || returnCount > 0) {
        fail(
          'Cannot delete a variant with sales, purchase orders, or returns.',
        );
      }
      if (positiveStock > 0) {
        await assertOpenPeriod(tx, user.branchId, getStoreTodayUtc());
      }

      await tx.stockMovement.deleteMany({ where: { variantId: id } });
      await tx.branchStock.deleteMany({ where: { variantId: id } });
      await tx.productVariant.delete({ where: { id } });

      await logSystemEvent(tx, {
        branchId: user.branchId,
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'VARIANT_DELETED',
        entityType: 'VARIANT',
        entityId: id,
        summary: `Deleted variant ${variant.itemCode}`,
      });
    }, TX_OPTIONS);

    revalidateStockViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatActionError(error) };
  }
}

export async function generateVariants(
  input: z.input<typeof variantSchema>,
): Promise<ActionResult<number>> {
  const user = await requireOwner();
  try {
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

      const uniqueColorIds = Array.from(new Set(data.colorIds));
      const uniqueSizes = Array.from(new Set(data.sizes));

      const colors = await tx.color.findMany({
        where: { id: { in: uniqueColorIds } },
      });
      const colorMap = new Map(colors.map((c) => [c.id, c]));

      const desired: Array<{
        colorId: string;
        size: string;
        itemCode: string;
      }> = [];
      for (const colorId of uniqueColorIds) {
        const color = colorMap.get(colorId);
        if (!color) fail('Color not found');
        for (const size of uniqueSizes) {
          desired.push({
            colorId,
            size,
            itemCode: generateItemCode({
              categoryCode: product.category.code as Parameters<
                typeof generateItemCode
              >[0]['categoryCode'],
              sequence: product.seqNumber,
              colorCode: color.code,
              size,
            }),
          });
        }
      }

      const existingVariants = await tx.productVariant.findMany({
        where: { itemCode: { in: desired.map((d) => d.itemCode) } },
        select: { id: true, itemCode: true },
      });
      const variantIdByCode = new Map(
        existingVariants.map((v) => [v.itemCode, v.id]),
      );

      const newVariantRows: Prisma.ProductVariantCreateManyInput[] = [];
      for (const item of desired) {
        if (!variantIdByCode.has(item.itemCode)) {
          const id = randomUUID();
          variantIdByCode.set(item.itemCode, id);
          newVariantRows.push({
            id,
            productId: product.id,
            colorId: item.colorId,
            size: item.size,
            itemCode: item.itemCode,
          });
        }
      }

      if (newVariantRows.length > 0) {
        await tx.productVariant.createMany({ data: newVariantRows });
      }

      const allVariantIds = Array.from(variantIdByCode.values());
      const existingStocks = await tx.branchStock.findMany({
        where: {
          branchId: user.branchId,
          variantId: { in: allVariantIds },
        },
        select: { variantId: true },
      });
      const existingStockSet = new Set(existingStocks.map((s) => s.variantId));

      const newStockRows: Prisma.BranchStockCreateManyInput[] = [];
      const newMovementRows: Prisma.StockMovementCreateManyInput[] = [];
      const createdCodes: string[] = [];

      for (const item of desired) {
        const variantId = variantIdByCode.get(item.itemCode)!;
        if (!existingStockSet.has(variantId)) {
          newStockRows.push({
            branchId: user.branchId,
            variantId,
            currentPcs: openingQty,
            avgUnitCost: product.defaultCost,
          });
          if (openingQty > 0) {
            newMovementRows.push({
              branchId: user.branchId,
              variantId,
              movementType: MovementType.OPENING,
              qtyChange: openingQty,
              unitCost: product.defaultCost,
              referenceType: 'OPENING_STOCK',
              referenceId: product.id,
              note: 'Initial opening stock',
              createdById: user.id,
            });
          }
          createdCodes.push(item.itemCode);
        }
      }

      if (newStockRows.length > 0) {
        await tx.branchStock.createMany({ data: newStockRows });
      }
      if (newMovementRows.length > 0) {
        await tx.stockMovement.createMany({ data: newMovementRows });
      }

      await logSystemEvent(tx, {
        branchId: user.branchId,
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'VARIANTS_GENERATED',
        entityType: 'VARIANT',
        entityId: product.id,
        summary: `Generated ${createdCodes.length} variants for ${product.nameEn}`,
        metadata: { itemCodes: createdCodes, openingQtyPerVariant: openingQty },
      });
      return createdCodes.length;
    }, TX_OPTIONS);

    revalidateStockViews();
    return { ok: true, data: created };
  } catch (error) {
    return { ok: false, error: formatActionError(error) };
  }
}

export async function adjustStock(
  input: z.input<typeof adjustmentSchema>,
): Promise<ActionResult> {
  const user = await requireOwner();
  try {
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
          ? weightedAverageCost(
              stock.currentPcs,
              stock.avgUnitCost,
              delta,
              unitCost,
            )
          : parsed.movementType === 'ADJUSTMENT' &&
              delta > 0 &&
              stock.avgUnitCost.isZero()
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
    }, TX_OPTIONS);

    revalidateStockViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatActionError(error) };
  }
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
