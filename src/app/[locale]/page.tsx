import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function LocaleHome({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const safeLocale = locale === 'mm' ? 'mm' : 'en';
  const user = await requireUser(safeLocale);
  redirect(
    user.role === 'OWNER'
      ? `/${safeLocale}/owner/dashboard`
      : `/${safeLocale}/pos`,
  );
}
