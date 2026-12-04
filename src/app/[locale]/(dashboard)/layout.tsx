import { AppShell } from '@/components/shared/app-shell';
import { requireUser } from '@/lib/auth';
import { logoutAction } from '@/actions/auth.actions';

export default async function DashboardLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const locale = (await params).locale === 'mm' ? 'mm' : 'en';
  const user = await requireUser(locale);
  return (
    <AppShell user={user} locale={locale} logoutAction={logoutAction}>
      {children}
    </AppShell>
  );
}
