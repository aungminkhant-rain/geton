import { getFinanceData } from '@/lib/finance-data';
import LedgerClient from '@/components/owner/ledger-client';
export default async function Page({ params }: { params: Promise<{ locale: 'en'|'mm' }> }) { const { locale } = await params; return <LedgerClient data={await getFinanceData()} locale={locale}/>; }
