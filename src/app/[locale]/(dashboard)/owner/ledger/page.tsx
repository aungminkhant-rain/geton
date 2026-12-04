import { assertOwner, requireOwner } from '@/lib/auth';
import { getFinanceData } from '@/lib/finance-data';
import LedgerClient from '@/components/owner/ledger-client';

export const dynamic = 'force-dynamic';

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = (await params).locale === 'mm' ? 'mm' : 'en';
  const user = await requireOwner(locale);
  assertOwner(user);
  return <LedgerClient data={await getFinanceData()} locale={locale} />;
}
