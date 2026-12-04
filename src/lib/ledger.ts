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

async function getLatestLedgerRow(
  tx: Prisma.TransactionClient,
  branchId: string,
  account: PaymentMethod,
): Promise<{ runningBalance: Prisma.Decimal; entryDate: Date } | null> {
  return tx.paymentLedger.findFirst({
    where: { branchId, account },
    orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    select: { runningBalance: true, entryDate: true },
  });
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
 * If the entry is backdated into an open period before a later entry,
 * running balances for that account are recalculated in a single SQL query.
 */
export async function postLedgerEntry(
  tx: Prisma.TransactionClient,
  userId: string,
  branchId: string,
  data: PostLedgerInput,
): Promise<void> {
  const normalizedDate = toUtcDateOnly(data.entryDate);
  const latest = await getLatestLedgerRow(tx, branchId, data.account);
  const isBackdated =
    latest !== null && toUtcDateOnly(latest.entryDate) > normalizedDate;
  const previous = latest?.runningBalance ?? new Prisma.Decimal(0);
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
  if (isBackdated) {
    await recalculateAccountBalances(tx, branchId, data.account);
  }
}

/**
 * Recomputes chronological running balances for a branch payment account
 * in a single PostgreSQL window-function UPDATE inside an existing transaction.
 */
export async function recalculateAccountBalances(
  tx: Prisma.TransactionClient,
  branchId: string,
  account: PaymentMethod,
): Promise<void> {
  await tx.$executeRaw`
    WITH recalculated AS (
      SELECT
        id,
        SUM(in_amount - out_amount) OVER (
          PARTITION BY branch_id, account
          ORDER BY entry_date ASC, created_at ASC, id ASC
        ) AS new_balance
      FROM payment_ledgers
      WHERE branch_id = ${branchId}::uuid
        AND account = ${account}::"PaymentMethod"
    )
    UPDATE payment_ledgers pl
    SET running_balance = r.new_balance
    FROM recalculated r
    WHERE pl.id = r.id
      AND pl.running_balance IS DISTINCT FROM r.new_balance
  `;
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
