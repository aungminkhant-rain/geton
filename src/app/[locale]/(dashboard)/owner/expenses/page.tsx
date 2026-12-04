import { assertOwner, requireOwner } from '@/lib/auth';
import { getFinanceData } from '@/lib/finance-data';
import ExpensesClient from '@/components/owner/expenses-client';

export const dynamic = 'force-dynamic';

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = (await params).locale === 'mm' ? 'mm' : 'en';
  const user = await requireOwner(locale);
  assertOwner(user);
  return <ExpensesClient data={await getFinanceData()} locale={locale} />;
}
