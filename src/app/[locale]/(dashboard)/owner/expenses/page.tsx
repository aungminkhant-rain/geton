import { getFinanceData } from '@/lib/finance-data';
import ExpensesClient from '@/components/owner/expenses-client';
export default async function Page({ params }: { params: Promise<{ locale: 'en'|'mm' }> }) { const { locale } = await params; return <ExpensesClient data={await getFinanceData()} locale={locale}/>; }
