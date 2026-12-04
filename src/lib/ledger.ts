import 'server-only';
import { LedgerSource, PaymentMethod, Prisma } from '@prisma/client';
import { nextRunningBalance } from '@/lib/accounting';

const STORE_UTC_OFFSET_MS = 6.5 * 60 * 60 * 1000; // Asia/Yangon (UTC+06:30)

/**
 * Normalizes a Date to UTC midnight (YYYY-MM-DDT00:00:00.000Z) so comparisons
 * against PostgreSQL `@db.Date` columns are immune to time-of-day boundary bugs.
 */
export function toUtcDateOnly(value: Date): Date {
  return new Date(
    Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()),
  );
}

/**
 * Returns today's calendar date in Myanmar time (Asia/Yangon, UTC+06:30)
 * represented as a UTC midnight Date suitable for `@db.Date` queries.
 */
export function getStoreTodayUtc(now: Date = new Date()): Date {
  const local = new Date(now.getTime() + STORE_UTC_OFFSET_MS);
  return new Date(
    Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()),
  );
}

export function formatIsoDateOnly(value: Date): string {
  return toUtcDateOnly(value).toISOString().slice(0, 10);
}

/**
 * Rejects any business mutation whose date falls within a LOCKED accounting
 * period (monthly or annual) for the branch.
 */
export async function assertOpenPeriod(
  tx: Prisma.TransactionClient,
  branchId: string,
  entryDate: Date,
): Promise<void> {
  const normalized = toUtcDateOnly(entryDate);
  const locked = await tx.accountingPeriod.findFirst({
    where: {
      branchId,
      status: 'LOCKED',
      startDate: { lte: normalized },
      endDate: { gte: normalized },
    },
    select: { id: true },
  });
  if (locked) {
    throw new Error('This date is inside a locked accounting period');
  }
}

async function getPreviousBalance(
  tx: Prisma.TransactionClient,
  branchId: string,
  account: PaymentMethod,
  normalizedDate: Date,
): Promise<Prisma.Decimal> {
  const latest = await tx.paymentLedger.findFirst({
    where: { branchId, account },
    orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    select: { runningBalance: true, entryDate: true },
  });
  if (latest && toUtcDateOnly(latest.entryDate) > normalizedDate) {
    throw new Error(
      'Backdated entries are not allowed after a later ledger entry',
    );
  }
  return latest?.runningBalance ?? new Prisma.Decimal(0);
}

export type PostLedgerInput = {
  entryDate: Date;
  account: PaymentMethod;
  amount: Prisma.Decimal;
  direction: 'IN' | 'OUT';
  sourceType: LedgerSource;
  subject: string;
  expenseCategoryId?: string;
  referenceId?: string;
};

/**
 * Atomically appends a chronological entry to `payment_ledgers` inside an
 * existing Prisma transaction. Never exposed as a Server Action.
 */
export async function postLedgerEntry(
  tx: Prisma.TransactionClient,
  userId: string,
  branchId: string,
  data: PostLedgerInput,
): Promise<void> {
  const normalizedDate = toUtcDateOnly(data.entryDate);
  const previous = await getPreviousBalance(
    tx,
    branchId,
    data.account,
    normalizedDate,
  );
  const runningBalance = nextRunningBalance(
    previous,
    data.amount,
    data.direction,
  );
  await tx.paymentLedger.create({
    data: {
      branchId,
      entryDate: normalizedDate,
      account: data.account,
      subject: data.subject.slice(0, 240),
      inAmount: data.direction === 'IN' ? data.amount : new Prisma.Decimal(0),
      outAmount: data.direction === 'OUT' ? data.amount : new Prisma.Decimal(0),
      runningBalance,
      sourceType: data.sourceType,
      expenseCategoryId: data.expenseCategoryId ?? null,
      referenceId: data.referenceId ?? null,
      createdById: userId,
    },
  });
}

/**
 * Recomputes chronological running balances for a branch payment account
 * inside an existing transaction (used after editing/deleting manual or
 * expense ledger rows so every subsequent running balance stays exact).
 */
export async function recalculateAccountBalances(
  tx: Prisma.TransactionClient,
  branchId: string,
  account: PaymentMethod,
): Promise<void> {
  const rows = await tx.paymentLedger.findMany({
    where: { branchId, account },
    orderBy: [{ entryDate: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      inAmount: true,
      outAmount: true,
      runningBalance: true,
    },
  });

  let running = new Prisma.Decimal(0);
  for (const row of rows) {
    running = running.add(row.inAmount).sub(row.outAmount);
    if (!running.eq(row.runningBalance)) {
      await tx.paymentLedger.update({
        where: { id: row.id },
        data: { runningBalance: running },
      });
    }
  }
}

/**
 * Retries a transaction on PostgreSQL / Prisma unique-constraint collisions
 * (P2002) when generating sequential document numbers (invoices, POs).
 */
export async function withUniqueRetry<T>(
  run: () => Promise<T>,
  maxAttempts = 4,
): Promise<T> {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      const isUniqueViolation =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002';
      if (!isUniqueViolation || attempt === maxAttempts) throw error;
    }
  }
  throw new Error('Unable to complete operation due to a concurrent conflict');
}
