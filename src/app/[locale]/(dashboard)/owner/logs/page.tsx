import { getAuditLogs } from '@/lib/audit-data';
import { LogsClient } from '@/components/logs/logs-client';
export const dynamic = 'force-dynamic';
export default async function LogsPage({ params }: { params: Promise<{ locale: string }> }) { const rows = await getAuditLogs(); const locale = (await params).locale === 'mm' ? 'mm' : 'en'; return <LogsClient rows={rows} locale={locale}/>; }
