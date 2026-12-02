'use server';

import { z } from 'zod';
import { LedgerSource, PaymentMethod, Prisma } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { assertOwner, requireOwner } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { nextRunningBalance } from '@/lib/accounting';
import { logSystemEvent } from '@/lib/audit';

const account = z.enum(['KBZPAY', 'AYAPAY', 'CASH']);
const date = z.coerce.date();
const manualSchema = z.object({ entryDate: date, account, direction: z.enum(['IN', 'OUT']), amount: z.coerce.number().positive().finite(), subject: z.string().trim().min(1).max(240) });
const transferSchema = z.object({ entryDate: date, fromAccount: account, toAccount: account, amount: z.coerce.number().positive().finite(), note: z.string().trim().max(240).optional() }).refine((value) => value.fromAccount !== value.toAccount, 'Transfer accounts must be different');
const expenseSchema = z.object({ entryDate: date, expenseCategoryId: z.string().uuid(), account, amount: z.coerce.number().positive().finite(), subject: z.string().trim().min(1).max(240) });
const categorySchema = z.object({ nameEn: z.string().trim().min(1).max(120), nameMm: z.string().trim().min(1).max(120), isOwnerDrawing: z.boolean().default(false) });
const toggleSchema = z.object({ categoryId: z.string().uuid(), isActive: z.boolean() });
function fail(message: string): never { throw new Error(message); }
export async function openDate(tx: Prisma.TransactionClient, branchId: string, entryDate: Date): Promise<void> {
  const locked = await tx.accountingPeriod.findFirst({ where: { branchId, status: 'LOCKED', startDate: { lte: entryDate }, endDate: { gte: entryDate } }, select: { id: true } });
  if (locked) fail('This date is inside a locked accounting period');
}
async function previousBalance(tx: Prisma.TransactionClient, branchId: string, method: PaymentMethod, entryDate: Date): Promise<Prisma.Decimal> {
  const latest = await tx.paymentLedger.findFirst({ where: { branchId, account: method }, orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }], select: { runningBalance: true, entryDate: true } });
  if (latest && latest.entryDate > entryDate) fail('Backdated entries are not allowed after a later ledger entry');
  return latest?.runningBalance ?? new Prisma.Decimal(0);
}
export async function ledgerEntry(tx: Prisma.TransactionClient, userId: string, branchId: string, data: { entryDate: Date; account: PaymentMethod; amount: Prisma.Decimal; direction: 'IN'|'OUT'; sourceType: LedgerSource; subject: string; expenseCategoryId?: string; referenceId?: string }): Promise<void> {
  const previous = await previousBalance(tx, branchId, data.account, data.entryDate);
  const runningBalance = nextRunningBalance(previous, data.amount, data.direction);
  await tx.paymentLedger.create({ data: { branchId, entryDate: data.entryDate, account: data.account, subject: data.subject, inAmount: data.direction === 'IN' ? data.amount : new Prisma.Decimal(0), outAmount: data.direction === 'OUT' ? data.amount : new Prisma.Decimal(0), runningBalance, sourceType: data.sourceType, expenseCategoryId: data.expenseCategoryId ?? null, referenceId: data.referenceId ?? null, createdById: userId } });
}

export async function recordManualLedgerEntry(input: z.input<typeof manualSchema>): Promise<void> {
  const user = await requireOwner(); assertOwner(user); const data = manualSchema.parse(input);
  await prisma.$transaction(async (tx) => { await openDate(tx, user.branchId, data.entryDate); const amount = new Prisma.Decimal(data.amount); await ledgerEntry(tx, user.id, user.branchId, { entryDate: data.entryDate, account: data.account, amount, direction: data.direction, sourceType: LedgerSource.MANUAL, subject: data.subject }); await logSystemEvent(tx, { branchId: user.branchId, actorUserId: user.id, actorName: user.fullName, actorRole: user.role, action: 'LEDGER_MANUAL_ENTRY', entityType: 'PAYMENT_LEDGER', summary: `Manual ${data.direction} of ${amount.toString()} MMK`, metadata: { account: data.account, direction: data.direction, amount: amount.toString(), subject: data.subject } });
  }); revalidatePath('/en/owner/ledger'); revalidatePath('/mm/owner/ledger');
}

export async function recordAccountTransfer(input: z.input<typeof transferSchema>): Promise<void> {
  const user = await requireOwner(); assertOwner(user); const data = transferSchema.parse(input);
  await prisma.$transaction(async (tx) => { await openDate(tx, user.branchId, data.entryDate); const amount = new Prisma.Decimal(data.amount); await ledgerEntry(tx, user.id, user.branchId, { entryDate: data.entryDate, account: data.fromAccount, amount, direction: 'OUT', sourceType: LedgerSource.TRANSFER_OUT, subject: data.note?.trim() || `Transfer to ${data.toAccount}` }); await ledgerEntry(tx, user.id, user.branchId, { entryDate: data.entryDate, account: data.toAccount, amount, direction: 'IN', sourceType: LedgerSource.TRANSFER_IN, subject: data.note?.trim() || `Transfer from ${data.fromAccount}` }); await logSystemEvent(tx, { branchId: user.branchId, actorUserId: user.id, actorName: user.fullName, actorRole: user.role, action: 'LEDGER_TRANSFER', entityType: 'PAYMENT_LEDGER', summary: `Transferred ${amount.toString()} MMK`, metadata: { fromAccount: data.fromAccount, toAccount: data.toAccount, amount: amount.toString() } });
  }); revalidatePath('/en/owner/ledger'); revalidatePath('/mm/owner/ledger');
}

export async function recordExpense(input: z.input<typeof expenseSchema>): Promise<void> {
  const user = await requireOwner(); assertOwner(user); const data = expenseSchema.parse(input);
  await prisma.$transaction(async (tx) => { await openDate(tx, user.branchId, data.entryDate); const category = await tx.expenseCategory.findUnique({ where: { id: data.expenseCategoryId }, select: { id: true, isActive: true, nameEn: true } }); if (!category || !category.isActive) fail('Expense category is not active'); const amount = new Prisma.Decimal(data.amount); await ledgerEntry(tx, user.id, user.branchId, { entryDate: data.entryDate, account: data.account, amount, direction: 'OUT', sourceType: LedgerSource.EXPENSE, expenseCategoryId: category.id, subject: data.subject }); await logSystemEvent(tx, { branchId: user.branchId, actorUserId: user.id, actorName: user.fullName, actorRole: user.role, action: 'EXPENSE_RECORDED', entityType: 'PAYMENT_LEDGER', summary: `Recorded ${amount.toString()} MMK expense`, metadata: { category: category.nameEn, account: data.account, amount: amount.toString(), subject: data.subject } });
  }); revalidatePath('/en/owner/expenses'); revalidatePath('/mm/owner/expenses'); revalidatePath('/en/owner/ledger'); revalidatePath('/mm/owner/ledger');
}

export async function createExpenseCategory(input: z.input<typeof categorySchema>): Promise<void> { const user = await requireOwner(); assertOwner(user); const data = categorySchema.parse(input); await prisma.$transaction(async (tx) => { const category = await tx.expenseCategory.create({ data }); await logSystemEvent(tx, { branchId: user.branchId, actorUserId: user.id, actorName: user.fullName, actorRole: user.role, action: 'EXPENSE_CATEGORY_CREATED', entityType: 'EXPENSE_CATEGORY', entityId: category.id, summary: `Created expense category ${category.nameEn}`, metadata: { nameEn: category.nameEn, nameMm: category.nameMm } }); }); revalidatePath('/en/owner/expenses'); revalidatePath('/mm/owner/expenses'); }
export async function toggleExpenseCategory(input: z.input<typeof toggleSchema>): Promise<void> { const user = await requireOwner(); assertOwner(user); const data = toggleSchema.parse(input); await prisma.$transaction(async (tx) => { const category = await tx.expenseCategory.update({ where: { id: data.categoryId }, data: { isActive: data.isActive } }); await logSystemEvent(tx, { branchId: user.branchId, actorUserId: user.id, actorName: user.fullName, actorRole: user.role, action: 'EXPENSE_CATEGORY_UPDATED', entityType: 'EXPENSE_CATEGORY', entityId: category.id, summary: `Set expense category ${category.nameEn} ${data.isActive ? 'active' : 'inactive'}` }); }); revalidatePath('/en/owner/expenses'); revalidatePath('/mm/owner/expenses'); }
