import { assertOwner, requireOwner } from '@/lib/auth';
import { getSupplierData } from '@/lib/supplier-data';
import SuppliersClient from '@/components/owner/suppliers-client';

export const dynamic = 'force-dynamic';

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = (await params).locale === 'mm' ? 'mm' : 'en';
  const user = await requireOwner(locale);
  assertOwner(user);
  return <SuppliersClient data={await getSupplierData()} locale={locale} />;
}
