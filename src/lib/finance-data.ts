import 'server-only';
import { Prisma } from '@prisma/client';
import { assertOwner, requireOwner } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export type LedgerRow = {
  id: string;
  date: string;
  account: string;
  subject: string;
  source: string;
  expenseCategoryId: string | null;
  expenseCategoryNameEn: string | null;
  expenseCategoryNameMm: string | null;
  isOwnerDrawing: boolean;
  inAmount: string;
  outAmount: string;
  runningBalance: string;
};

export type FinanceData = {
  rows: LedgerRow[];
  categories: Array<{
    id: string;
    nameEn: string;
    nameMm: string;
    isOwnerDrawing: boolean;
    isActive: boolean;
  }>;
  balances: Record<'KBZPAY' | 'AYAPAY' | 'CASH', string>;
  totalIn: string;
  totalOut: string;
};

export async function getFinanceData(): Promise<FinanceData> {
  const user = await requireOwner();
  assertOwner(user);

  const [ledgers, categories, latestKbz, latestAya, latestCash] =
    await Promise.all([
      prisma.paymentLedger.findMany({
        where: { branchId: user.branchId },
        orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
        take: 1000,
        include: { expenseCategory: true },
      }),
      prisma.expenseCategory.findMany({ orderBy: { nameEn: 'asc' } }),
      prisma.paymentLedger.findFirst({
        where: { branchId: user.branchId, account: 'KBZPAY' },
        orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
        select: { runningBalance: true },
      }),
      prisma.paymentLedger.findFirst({
        where: { branchId: user.branchId, account: 'AYAPAY' },
        orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
        select: { runningBalance: true },
      }),
      prisma.paymentLedger.findFirst({
        where: { branchId: user.branchId, account: 'CASH' },
        orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
        select: { runningBalance: true },
      }),
    ]);

  const zero = new Prisma.Decimal(0);

  return {
    rows: ledgers.map((row) => ({
      id: row.id,
      date: row.entryDate.toISOString(),
      account: row.account,
      subject: row.subject,
      source: row.sourceType,
      expenseCategoryId: row.expenseCategoryId,
      expenseCategoryNameEn: row.expenseCategory?.nameEn ?? null,
      expenseCategoryNameMm: row.expenseCategory?.nameMm ?? null,
      isOwnerDrawing: row.expenseCategory?.isOwnerDrawing ?? false,
      inAmount: row.inAmount.toString(),
      outAmount: row.outAmount.toString(),
      runningBalance: row.runningBalance.toString(),
    })),
    categories: categories.map((category) => ({
      id: category.id,
      nameEn: category.nameEn,
      nameMm: category.nameMm,
      isOwnerDrawing: category.isOwnerDrawing,
      isActive: category.isActive,
    })),
    balances: {
      KBZPAY: (latestKbz?.runningBalance ?? zero).toString(),
      AYAPAY: (latestAya?.runningBalance ?? zero).toString(),
      CASH: (latestCash?.runningBalance ?? zero).toString(),
    },
    totalIn: ledgers.reduce((sum, row) => sum.add(row.inAmount), zero).toString(),
    totalOut: ledgers
      .reduce((sum, row) => sum.add(row.outAmount), zero)
      .toString(),
  };
}
