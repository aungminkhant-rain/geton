'use server';

import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { assertOwner, requireOwner, requireUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { generateItemCode } from '@/lib/item-code';
import { weightedAverageCost } from '@/lib/accounting';
import { logSystemEvent } from '@/lib/audit';

const productSchema = z.object({ nameEn: z.string().trim().min(1).max(180), nameMm: z.string().trim().min(1).max(180), categoryId: z.string().uuid(), defaultCost: z.coerce.number().nonnegative().finite(), defaultSellPrice: z.coerce.number().nonnegative().finite(), isActive: z.boolean(), isSet: z.boolean(), splitTopProductId: z.string().uuid().nullable(), splitPantProductId: z.string().uuid().nullable() });
const colorSchema = z.object({ code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,4}$/), nameEn: z.string().trim().min(1).max(80), nameMm: z.string().trim().min(1).max(80), hexCode: z.string().trim().regex(/^#[0-9A-F]{6}$/i).nullable() });
const variantSchema = z.object({ productId: z.string().uuid(), colorIds: z.array(z.string().uuid()).min(1), sizes: z.array(z.string().trim().toUpperCase().regex(/^[A-Z0-9]+$/)).min(1) });
const adjustmentSchema = z.object({ variantId: z.string().uuid(), movementType: z.enum(['RESTOCK', 'ADJUSTMENT', 'DAMAGED']), qtyChange: z.coerce.number().int().nonnegative(), unitCost: z.coerce.number().nonnegative().finite().nullable(), note: z.string().trim().max(500) });
function fail(message: string): never { throw new Error(message); }
function paths(): void { revalidatePath('/en/stock'); revalidatePath('/mm/stock'); }

export async function createProduct(input: z.input<typeof productSchema>): Promise<void> { const user = await requireOwner(); assertOwner(user); const data = productSchema.parse(input); await prisma.$transaction(async (tx) => { const category = await tx.category.findUnique({ where: { id: data.categoryId } }); if (!category) fail('Category not found'); const last = await tx.product.aggregate({ where: { categoryId: data.categoryId }, _max: { seqNumber: true } }); const seqNumber = (last._max.seqNumber ?? 0) + 1; const product = await tx.product.create({ data: { categoryId: data.categoryId, seqNumber, nameEn: data.nameEn, nameMm: data.nameMm, defaultCost: new Prisma.Decimal(data.defaultCost), defaultSellPrice: new Prisma.Decimal(data.defaultSellPrice), isActive: data.isActive, isSet: data.isSet, splitTopProductId: data.splitTopProductId, splitPantProductId: data.splitPantProductId } }); await logSystemEvent(tx, { branchId: user.branchId, actorUserId: user.id, actorName: user.fullName, actorRole: user.role, action: 'PRODUCT_CREATED', entityType: 'PRODUCT', entityId: product.id, summary: `Created product ${product.nameEn}`, metadata: { seqNumber, categoryCode: category.code } }); }); paths(); }

export async function updateProduct(productId: string, input: z.input<typeof productSchema>): Promise<void> { const user = await requireOwner(); assertOwner(user); const id = z.string().uuid().parse(productId); const data = productSchema.parse(input); await prisma.$transaction(async (tx) => { const product = await tx.product.update({ where: { id }, data: { categoryId: data.categoryId, nameEn: data.nameEn, nameMm: data.nameMm, defaultCost: new Prisma.Decimal(data.defaultCost), defaultSellPrice: new Prisma.Decimal(data.defaultSellPrice), isActive: data.isActive, isSet: data.isSet, splitTopProductId: data.splitTopProductId, splitPantProductId: data.splitPantProductId } }); await tx.branchStock.updateMany({ where: { variant: { productId: id }, currentPcs: 0 }, data: { avgUnitCost: new Prisma.Decimal(data.defaultCost) } }); await logSystemEvent(tx, { branchId: user.branchId, actorUserId: user.id, actorName: user.fullName, actorRole: user.role, action: 'PRODUCT_UPDATED', entityType: 'PRODUCT', entityId: product.id, summary: `Updated product ${product.nameEn}` }); }); paths(); }

export async function createColor(input: z.input<typeof colorSchema>): Promise<void> { const user = await requireOwner(); assertOwner(user); const data = colorSchema.parse(input); await prisma.$transaction(async (tx) => { const color = await tx.color.create({ data: { code: data.code, nameEn: data.nameEn, nameMm: data.nameMm, hexCode: data.hexCode } }); await logSystemEvent(tx, { branchId: user.branchId, actorUserId: user.id, actorName: user.fullName, actorRole: user.role, action: 'COLOR_CREATED', entityType: 'COLOR', entityId: color.id, summary: `Created color ${color.code}` }); }); paths(); }

export async function generateVariants(input: z.input<typeof variantSchema>): Promise<number> { const user = await requireOwner(); assertOwner(user); const data = variantSchema.parse(input); const created = await prisma.$transaction(async (tx) => { const product = await tx.product.findUnique({ where: { id: data.productId }, include: { category: true } }); if (!product) fail('Product not found'); await tx.branchStock.updateMany({ where: { variant: { productId: product.id }, currentPcs: 0 }, data: { avgUnitCost: product.defaultCost } }); let count = 0; const codes: string[] = []; for (const colorId of data.colorIds) { const color = await tx.color.findUnique({ where: { id: colorId } }); if (!color) fail('Color not found'); for (const size of data.sizes) { const itemCode = generateItemCode({ categoryCode: product.category.code as Parameters<typeof generateItemCode>[0]['categoryCode'], sequence: product.seqNumber, colorCode: color.code, size }); const existing = await tx.productVariant.findUnique({ where: { itemCode } }); if (existing) continue; const variant = await tx.productVariant.create({ data: { productId: product.id, colorId, size, itemCode } }); await tx.branchStock.create({ data: { branchId: user.branchId, variantId: variant.id, avgUnitCost: product.defaultCost } }); codes.push(itemCode); count += 1; } } await logSystemEvent(tx, { branchId: user.branchId, actorUserId: user.id, actorName: user.fullName, actorRole: user.role, action: 'VARIANTS_GENERATED', entityType: 'VARIANT', entityId: product.id, summary: `Generated ${count} variants for ${product.nameEn}`, metadata: { itemCodes: codes } }); return count; }); paths(); return created; }

export async function adjustStock(input: z.input<typeof adjustmentSchema>): Promise<void> {
  const user = await requireOwner();
  assertOwner(user);
  const parsed = adjustmentSchema.parse(input);
  if (parsed.movementType === 'RESTOCK' && parsed.qtyChange <= 0) fail('Restock quantity must be positive');
  if (parsed.movementType === 'DAMAGED' && parsed.qtyChange <= 0) fail('Damaged quantity must be positive');
  if (parsed.movementType === 'RESTOCK' && parsed.unitCost === null) fail('Unit cost is required for restock');

  await prisma.$transaction(async (tx) => {
    const stock = await tx.branchStock.findUnique({
      where: { branchId_variantId: { branchId: user.branchId, variantId: parsed.variantId } },
      include: { variant: true },
    });
    if (!stock) fail('Stock record not found');

    const delta = parsed.movementType === 'ADJUSTMENT'
      ? parsed.qtyChange - stock.currentPcs
      : parsed.movementType === 'DAMAGED'
        ? -Math.abs(parsed.qtyChange)
        : parsed.qtyChange;

    if (delta === 0) fail('Quantity is unchanged');

    const nextPcs = stock.currentPcs + delta;
    if (nextPcs < 0) fail('Stock cannot become negative');

    const unitCost = parsed.unitCost === null ? stock.avgUnitCost : new Prisma.Decimal(parsed.unitCost);
    const nextAvg = parsed.movementType === 'RESTOCK'
      ? weightedAverageCost(stock.currentPcs, stock.avgUnitCost, delta, unitCost)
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
      metadata: { movementType: parsed.movementType, previousPcs: stock.currentPcs, nextPcs, note: parsed.note },
    });
  });
  paths();
}

export async function getMovements(variantId: string): Promise<Array<{ id: string; movementType: string; qtyChange: number; unitCost?: string; note: string | null; createdAt: string }>> { const user = await requireUser(); const id = z.string().uuid().parse(variantId); const rows = await prisma.stockMovement.findMany({ where: { branchId: user.branchId, variantId: id }, orderBy: { createdAt: 'desc' } }); return rows.map((row) => ({ id: row.id, movementType: row.movementType, qtyChange: row.qtyChange, ...(user.role === 'OWNER' ? { unitCost: row.unitCost.toString() } : {}), note: row.note, createdAt: row.createdAt.toISOString() })); }
