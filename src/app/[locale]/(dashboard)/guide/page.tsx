import type { Metadata } from 'next';
import { requireUser } from '@/lib/auth';
import { GuideClient } from '@/components/guide/guide-client';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'User Guide & Docs',
};

export default async function GuidePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const safeLocale = locale === 'mm' ? 'mm' : 'en';
  const user = await requireUser(safeLocale);

  return (
    <GuideClient
      locale={safeLocale}
      role={user.role}
      branchName={user.branchName}
    />
  );
}
