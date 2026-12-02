import { assertOwner, requireOwner } from '@/lib/auth';
import { getDashboardData, type DashboardPeriod } from '@/lib/dashboard-data';
import DashboardClient from '@/components/owner/dashboard-client';

export const dynamic = 'force-dynamic';

type SearchParams = Promise<{ period?: string }>;

const PERIODS: DashboardPeriod[] = ['today', 'week', 'month', 'year'];

function parsePeriod(value: string | undefined): DashboardPeriod {
  return PERIODS.includes(value as DashboardPeriod)
    ? (value as DashboardPeriod)
    : 'month';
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
  const data = await getDashboardData(parsePeriod(query.period));

  return (
    <DashboardClient
      data={data}
      locale={locale === 'mm' ? 'mm' : 'en'}
    />
  );
}
