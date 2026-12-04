'use server';

import { z } from 'zod';
import { LedgerSource, Prisma } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { assertOwner, requireOwner } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logSystemEvent } from '@/lib/audit';
import { assertOpenPeriod, postLedgerEntry, toUtcDateOnly } from '@/lib/ledger';

const account = z.enum(['KBZPAY', 'AYAPAY', 'CASH']);
const date = z.coerce.date();

const manualSchema = z.object({
  entryDate: date,
  account,
  direction: z.enum(['IN', 'OUT']),
  amount: z.coerce.number().positive().finite(),
  subject: z.string().trim().min(1).max(240),
});

const transferSchema = z
  .object({
    entryDate: date,
    fromAccount: account,
    toAccount: account,
    amount: z.coerce.number().positive().finite(),
    note: z.string().trim().max(240).optional(),
  })
  .refine(
    (value) => value.fromAccount !== value.toAccount,
    'Transfer accounts must be different',
  );

const expenseSchema = z.object({
  entryDate: date,
  expenseCategoryId: z.string().uuid(),
  account,
  amount: z.coerce.number().positive().finite(),
  subject: z.string().trim().min(1).max(240),
});

const categorySchema = z.object({
  nameEn: z.string().trim().min(1).max(120),
  nameMm: z.string().trim().min(1).max(120),
  isOwnerDrawing: z.boolean().default(false),
});

const toggleSchema = z.object({
  categoryId: z.string().uuid(),
  isActive: z.boolean(),
});

function fail(message: string): never {
  throw new Error(message);
}

function revalidateFinanceViews(): void {
  for (const locale of ['en', 'mm'] as const) {
    revalidatePath(`/${locale}/owner/ledger`);
    revalidatePath(`/${locale}/owner/expenses`);
    revalidatePath(`/${locale}/owner/dashboard`);
    revalidatePath(`/${locale}/owner/closing`);
    revalidatePath(`/${locale}/owner/reports`);
    revalidatePath(`/${locale}/owner/logs`);
  }
}

export async function recordManualLedgerEntry(
  input: z.input<typeof manualSchema>,
): Promise<void> {
  const user = await requireOwner();
  assertOwner(user);
  const data = manualSchema.parse(input);
  const entryDate = toUtcDateOnly(data.entryDate);

  await prisma.$transaction(async (tx) => {
    await assertOpenPeriod(tx, user.branchId, entryDate);
    const amount = new Prisma.Decimal(data.amount);
    await postLedgerEntry(tx, user.id, user.branchId, {
      entryDate,
      account: data.account,
      amount,
      direction: data.direction,
      sourceType: LedgerSource.MANUAL,
      subject: data.subject,
    });
    await logSystemEvent(tx, {
      branchId: user.branchId,
      actorUserId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'LEDGER_MANUAL_ENTRY',
      entityType: 'PAYMENT_LEDGER',
      summary: `Manual ${data.direction} of ${amount.toString()} MMK`,
      metadata: {
        account: data.account,
        direction: data.direction,
        amount: amount.toString(),
        subject: data.subject,
      },
    });
  });

  revalidateFinanceViews();
}

export async function recordAccountTransfer(
  input: z.input<typeof transferSchema>,
): Promise<void> {
  const user = await requireOwner();
  assertOwner(user);
  const data = transferSchema.parse(input);
  const entryDate = toUtcDateOnly(data.entryDate);

  await prisma.$transaction(async (tx) => {
    await assertOpenPeriod(tx, user.branchId, entryDate);
    const amount = new Prisma.Decimal(data.amount);
    await postLedgerEntry(tx, user.id, user.branchId, {
      entryDate,
      account: data.fromAccount,
      amount,
      direction: 'OUT',
      sourceType: LedgerSource.TRANSFER_OUT,
      subject: data.note?.trim() || `Transfer to ${data.toAccount}`,
    });
    await postLedgerEntry(tx, user.id, user.branchId, {
      entryDate,
      account: data.toAccount,
      amount,
      direction: 'IN',
      sourceType: LedgerSource.TRANSFER_IN,
      subject: data.note?.trim() || `Transfer from ${data.fromAccount}`,
    });
    await logSystemEvent(tx, {
      branchId: user.branchId,
      actorUserId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'LEDGER_TRANSFER',
      entityType: 'PAYMENT_LEDGER',
      summary: `Transferred ${amount.toString()} MMK from ${data.fromAccount} to ${data.toAccount}`,
      metadata: {
        fromAccount: data.fromAccount,
        toAccount: data.toAccount,
        amount: amount.toString(),
      },
    });
  });

  revalidateFinanceViews();
}

export async function recordExpense(
  input: z.input<typeof expenseSchema>,
): Promise<void> {
  const user = await requireOwner();
  assertOwner(user);
  const data = expenseSchema.parse(input);
  const entryDate = toUtcDateOnly(data.entryDate);

  await prisma.$transaction(async (tx) => {
    await assertOpenPeriod(tx, user.branchId, entryDate);
    const category = await tx.expenseCategory.findUnique({
      where: { id: data.expenseCategoryId },
      select: { id: true, isActive: true, nameEn: true, isOwnerDrawing: true },
    });
    if (!category || !category.isActive) {
      fail('Expense category is not active');
    }
    const amount = new Prisma.Decimal(data.amount);
    await postLedgerEntry(tx, user.id, user.branchId, {
      entryDate,
      account: data.account,
      amount,
      direction: 'OUT',
      sourceType: LedgerSource.EXPENSE,
      expenseCategoryId: category.id,
      subject: data.subject,
    });
    await logSystemEvent(tx, {
      branchId: user.branchId,
      actorUserId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'EXPENSE_RECORDED',
      entityType: 'PAYMENT_LEDGER',
      summary: `Recorded ${amount.toString()} MMK ${category.isOwnerDrawing ? 'owner drawing' : 'expense'} (${category.nameEn})`,
      metadata: {
        category: category.nameEn,
        isOwnerDrawing: category.isOwnerDrawing,
        account: data.account,
        amount: amount.toString(),
        subject: data.subject,
      },
    });
  });

  revalidateFinanceViews();
}

export async function createExpenseCategory(
  input: z.input<typeof categorySchema>,
): Promise<void> {
  const user = await requireOwner();
  assertOwner(user);
  const data = categorySchema.parse(input);

  await prisma.$transaction(async (tx) => {
    const existing = await tx.expenseCategory.findUnique({
      where: { nameEn: data.nameEn },
      select: { id: true },
    });
    if (existing) {
      fail('An expense category with this English name already exists');
    }
    const category = await tx.expenseCategory.create({ data });
    await logSystemEvent(tx, {
      branchId: user.branchId,
      actorUserId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'EXPENSE_CATEGORY_CREATED',
      entityType: 'EXPENSE_CATEGORY',
      entityId: category.id,
      summary: `Created expense category ${category.nameEn}`,
      metadata: {
        nameEn: category.nameEn,
        nameMm: category.nameMm,
        isOwnerDrawing: category.isOwnerDrawing,
      },
    });
  });

  revalidateFinanceViews();
}

export async function toggleExpenseCategory(
  input: z.input<typeof toggleSchema>,
): Promise<void> {
  const user = await requireOwner();
  assertOwner(user);
  const data = toggleSchema.parse(input);

  await prisma.$transaction(async (tx) => {
    const category = await tx.expenseCategory.update({
      where: { id: data.categoryId },
      data: { isActive: data.isActive },
    });
    await logSystemEvent(tx, {
      branchId: user.branchId,
      actorUserId: user.id,
      actorName: user.fullName,
      actorRole: user.role,
      action: 'EXPENSE_CATEGORY_UPDATED',
      entityType: 'EXPENSE_CATEGORY',
      entityId: category.id,
      summary: `Set expense category ${category.nameEn} ${data.isActive ? 'active' : 'inactive'}`,
    });
  });

  revalidateFinanceViews();
}
