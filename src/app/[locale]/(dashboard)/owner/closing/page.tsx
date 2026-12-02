import { assertOwner, requireOwner } from '@/lib/auth';
import { getClosingData } from '@/lib/closing-data';
import ClosingClient from '@/components/owner/closing-client';

export const dynamic = 'force-dynamic';

type SearchParams = Promise<{ year?: string; month?: string }>;

function boundedInteger(
  value: string | undefined,
  min: number,
  max: number,
  fallback: number,
): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) return fallback;
  return parsed;
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: SearchParams;
}) {
  const user = await requireOwner();
  assertOwner(user);

  const { locale } = await params;
  const query = await searchParams;
  const now = new Date();
  const year = boundedInteger(
    query.year,
    2000,
    2200,
    now.getUTCFullYear(),
  );
  const month = boundedInteger(query.month, 1, 12, now.getUTCMonth() + 1);

  const data = await getClosingData(year, month);
  return (
    <ClosingClient
      data={data}
      locale={locale === 'mm' ? 'mm' : 'en'}
    />
  );
}
