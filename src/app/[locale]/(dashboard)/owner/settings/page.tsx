import { assertOwner, requireOwner } from '@/lib/auth';
import { getSettingsData } from '@/lib/settings-data';
import SettingsClient from '@/components/owner/settings-client';

export const dynamic = 'force-dynamic';

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const user = await requireOwner();
  assertOwner(user);

  const { locale } = await params;
  const data = await getSettingsData();

  return (
    <SettingsClient data={data} locale={locale === 'mm' ? 'mm' : 'en'} />
  );
}
