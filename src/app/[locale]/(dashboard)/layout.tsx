import { AppShell } from '@/components/shared/app-shell';
import { requireUser } from '@/lib/auth';
import { logoutAction } from '@/actions/auth.actions';
export default async function DashboardLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) { const user = await requireUser(); const locale = (await params).locale === 'mm' ? 'mm' : 'en'; return <AppShell user={user} locale={locale} logoutAction={logoutAction}>{children}</AppShell>; }
