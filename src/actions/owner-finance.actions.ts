'use server';

import { z } from 'zod';
import { LedgerSource, Prisma } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { assertOwner, requireOwner } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logSystemEvent } from '@/lib/audit';
import {
  assertOpenPeriod,
  postLedgerEntry,
  recalculateAccountBalances,
  toUtcDateOnly,
} from '@/lib/ledger';

const TX_OPTIONS = { maxWait: 10_000, timeout: 20_000 } as const;

export type FinanceActionResult = { ok: true } | { ok: false; error: string };

function formatError(error: unknown): string {
  if (error instanceof z.ZodError) {
    const first = error.issues[0];
    return first ? first.message : 'Invalid input values.';
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') return 'A duplicate record already exists.';
    if (error.code === 'P2025') return 'Record not found.';
    if (error.code === 'P2028') return 'Request timed out. Please try again.';
  }
  if (error instanceof Error && error.message) return error.message;
  return 'Unable to save changes. Please try again.';
}

const account = z.enum(['KBZPAY', 'AYAPAY', 'CASH']);
const date = z.coerce.date();

const manualSchema = z.object({
  entryDate: date,
  account,
  direction: z.enum(['IN', 'OUT']),
  amount: z.coerce.number().positive().finite(),
  subject: z.string().trim().min(1).max(240),
});

const updateManualSchema = manualSchema.extend({
  entryId: z.string().uuid(),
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

const updateExpenseSchema = expenseSchema.extend({
  entryId: z.string().uuid(),
});

const categorySchema = z.object({
  nameEn: z.string().trim().min(1).max(120),
  nameMm: z.string().trim().min(1).max(120),
  isOwnerDrawing: z.boolean().default(false),
});

const updateCategorySchema = categorySchema.extend({
  categoryId: z.string().uuid(),
  isActive: z.boolean(),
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
): Promise<FinanceActionResult> {
  const user = await requireOwner();
  try {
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
    }, TX_OPTIONS);

    revalidateFinanceViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}

export async function updateManualLedgerEntry(
  input: z.input<typeof updateManualSchema>,
): Promise<FinanceActionResult> {
  const user = await requireOwner();
  try {
    assertOwner(user);
    const data = updateManualSchema.parse(input);
    const entryDate = toUtcDateOnly(data.entryDate);

    await prisma.$transaction(async (tx) => {
      const existing = await tx.paymentLedger.findFirst({
        where: { id: data.entryId, branchId: user.branchId },
      });
      if (!existing) fail('Ledger entry not found');
      if (existing.sourceType !== LedgerSource.MANUAL) {
        fail('Only manual ledger entries can be edited here');
      }

      await assertOpenPeriod(tx, user.branchId, existing.entryDate);
      await assertOpenPeriod(tx, user.branchId, entryDate);

      const amount = new Prisma.Decimal(data.amount);
      await tx.paymentLedger.update({
        where: { id: existing.id },
        data: {
          entryDate,
          account: data.account,
          subject: data.subject.slice(0, 240),
          inAmount: data.direction === 'IN' ? amount : new Prisma.Decimal(0),
          outAmount: data.direction === 'OUT' ? amount : new Prisma.Decimal(0),
        },
      });

      await recalculateAccountBalances(tx, user.branchId, existing.account);
      if (data.account !== existing.account) {
        await recalculateAccountBalances(tx, user.branchId, data.account);
      }

      await logSystemEvent(tx, {
        branchId: user.branchId,
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'LEDGER_MANUAL_UPDATED',
        entityType: 'PAYMENT_LEDGER',
        entityId: existing.id,
        summary: `Updated manual ${data.direction} entry (${amount.toString()} MMK)`,
        metadata: {
          account: data.account,
          direction: data.direction,
          amount: amount.toString(),
          subject: data.subject,
        },
      });
    }, TX_OPTIONS);

    revalidateFinanceViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}

export async function deleteManualLedgerEntry(
  entryId: string,
): Promise<FinanceActionResult> {
  const user = await requireOwner();
  try {
    assertOwner(user);
    const id = z.string().uuid().parse(entryId);

    await prisma.$transaction(async (tx) => {
      const existing = await tx.paymentLedger.findFirst({
        where: { id, branchId: user.branchId },
      });
      if (!existing) fail('Ledger entry not found');
      if (existing.sourceType !== LedgerSource.MANUAL) {
        fail('Only manual ledger entries can be deleted here');
      }

      await assertOpenPeriod(tx, user.branchId, existing.entryDate);

      await tx.paymentLedger.delete({ where: { id: existing.id } });
      await recalculateAccountBalances(tx, user.branchId, existing.account);

      await logSystemEvent(tx, {
        branchId: user.branchId,
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'LEDGER_MANUAL_DELETED',
        entityType: 'PAYMENT_LEDGER',
        entityId: existing.id,
        summary: `Deleted manual ledger entry "${existing.subject}"`,
        metadata: {
          account: existing.account,
          inAmount: existing.inAmount.toString(),
          outAmount: existing.outAmount.toString(),
        },
      });
    }, TX_OPTIONS);

    revalidateFinanceViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}

export async function recordAccountTransfer(
  input: z.input<typeof transferSchema>,
): Promise<FinanceActionResult> {
  const user = await requireOwner();
  try {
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
    }, TX_OPTIONS);

    revalidateFinanceViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}

export async function recordExpense(
  input: z.input<typeof expenseSchema>,
): Promise<FinanceActionResult> {
  const user = await requireOwner();
  try {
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
    }, TX_OPTIONS);

    revalidateFinanceViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}

export async function updateExpense(
  input: z.input<typeof updateExpenseSchema>,
): Promise<FinanceActionResult> {
  const user = await requireOwner();
  try {
    assertOwner(user);
    const data = updateExpenseSchema.parse(input);
    const entryDate = toUtcDateOnly(data.entryDate);

    await prisma.$transaction(async (tx) => {
      const existing = await tx.paymentLedger.findFirst({
        where: { id: data.entryId, branchId: user.branchId },
      });
      if (!existing || existing.sourceType !== LedgerSource.EXPENSE) {
        fail('Expense entry not found');
      }

      await assertOpenPeriod(tx, user.branchId, existing.entryDate);
      await assertOpenPeriod(tx, user.branchId, entryDate);

      const category = await tx.expenseCategory.findUnique({
        where: { id: data.expenseCategoryId },
        select: { id: true, nameEn: true },
      });
      if (!category) fail('Expense category not found');

      const amount = new Prisma.Decimal(data.amount);
      await tx.paymentLedger.update({
        where: { id: existing.id },
        data: {
          entryDate,
          account: data.account,
          expenseCategoryId: category.id,
          subject: data.subject.slice(0, 240),
          outAmount: amount,
        },
      });

      await recalculateAccountBalances(tx, user.branchId, existing.account);
      if (data.account !== existing.account) {
        await recalculateAccountBalances(tx, user.branchId, data.account);
      }

      await logSystemEvent(tx, {
        branchId: user.branchId,
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'EXPENSE_UPDATED',
        entityType: 'PAYMENT_LEDGER',
        entityId: existing.id,
        summary: `Updated expense "${data.subject}" (${amount.toString()} MMK)`,
        metadata: {
          category: category.nameEn,
          account: data.account,
          amount: amount.toString(),
        },
      });
    }, TX_OPTIONS);

    revalidateFinanceViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}

export async function deleteExpense(
  entryId: string,
): Promise<FinanceActionResult> {
  const user = await requireOwner();
  try {
    assertOwner(user);
    const id = z.string().uuid().parse(entryId);

    await prisma.$transaction(async (tx) => {
      const existing = await tx.paymentLedger.findFirst({
        where: { id, branchId: user.branchId },
      });
      if (!existing || existing.sourceType !== LedgerSource.EXPENSE) {
        fail('Expense entry not found');
      }

      await assertOpenPeriod(tx, user.branchId, existing.entryDate);

      await tx.paymentLedger.delete({ where: { id: existing.id } });
      await recalculateAccountBalances(tx, user.branchId, existing.account);

      await logSystemEvent(tx, {
        branchId: user.branchId,
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'EXPENSE_DELETED',
        entityType: 'PAYMENT_LEDGER',
        entityId: existing.id,
        summary: `Deleted expense "${existing.subject}" (${existing.outAmount.toString()} MMK)`,
        metadata: {
          account: existing.account,
          amount: existing.outAmount.toString(),
        },
      });
    }, TX_OPTIONS);

    revalidateFinanceViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}

export async function createExpenseCategory(
  input: z.input<typeof categorySchema>,
): Promise<FinanceActionResult> {
  const user = await requireOwner();
  try {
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
    }, TX_OPTIONS);

    revalidateFinanceViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}

export async function updateExpenseCategory(
  input: z.input<typeof updateCategorySchema>,
): Promise<FinanceActionResult> {
  const user = await requireOwner();
  try {
    assertOwner(user);
    const data = updateCategorySchema.parse(input);

    await prisma.$transaction(async (tx) => {
      const existing = await tx.expenseCategory.findUnique({
        where: { id: data.categoryId },
      });
      if (!existing) fail('Expense category not found');

      if (data.nameEn !== existing.nameEn) {
        const dup = await tx.expenseCategory.findUnique({
          where: { nameEn: data.nameEn },
          select: { id: true },
        });
        if (dup) fail('Another category already uses this English name');
      }

      const category = await tx.expenseCategory.update({
        where: { id: data.categoryId },
        data: {
          nameEn: data.nameEn,
          nameMm: data.nameMm,
          isOwnerDrawing: data.isOwnerDrawing,
          isActive: data.isActive,
        },
      });

      await logSystemEvent(tx, {
        branchId: user.branchId,
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'EXPENSE_CATEGORY_UPDATED',
        entityType: 'EXPENSE_CATEGORY',
        entityId: category.id,
        summary: `Updated expense category ${category.nameEn}`,
      });
    }, TX_OPTIONS);

    revalidateFinanceViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}

export async function deleteExpenseCategory(
  categoryId: string,
): Promise<FinanceActionResult> {
  const user = await requireOwner();
  try {
    assertOwner(user);
    const id = z.string().uuid().parse(categoryId);

    await prisma.$transaction(async (tx) => {
      const category = await tx.expenseCategory.findUnique({
        where: { id },
        include: { _count: { select: { ledgers: true } } },
      });
      if (!category) fail('Expense category not found');
      if (category._count.ledgers > 0) {
        fail(
          'Cannot delete a category with recorded expenses. Deactivate it instead.',
        );
      }

      await tx.expenseCategory.delete({ where: { id } });

      await logSystemEvent(tx, {
        branchId: user.branchId,
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'EXPENSE_CATEGORY_DELETED',
        entityType: 'EXPENSE_CATEGORY',
        entityId: id,
        summary: `Deleted expense category ${category.nameEn}`,
      });
    }, TX_OPTIONS);

    revalidateFinanceViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}

export async function toggleExpenseCategory(
  input: z.input<typeof toggleSchema>,
): Promise<FinanceActionResult> {
  const user = await requireOwner();
  try {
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
    }, TX_OPTIONS);

    revalidateFinanceViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}
