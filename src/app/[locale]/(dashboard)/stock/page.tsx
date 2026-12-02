import { getStockData } from '@/lib/stock-data';
import { StockClient } from '@/components/stock/stock-client';

export const dynamic = 'force-dynamic';

export default async function StockPage({ params }: { params: Promise<{ locale: string }> }) {
  const data = await getStockData();
  const locale = (await params).locale === 'mm' ? 'mm' : 'en';
  return <StockClient data={data} locale={locale} />;
}
