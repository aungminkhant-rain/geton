import { getOrdersData } from '@/lib/orders-data';
import OrdersClient from '@/components/orders/orders-client';

export default async function Page({ params }: { params: Promise<{ locale: 'en'|'mm' }> }) {
  const { locale } = await params;
  return <OrdersClient data={await getOrdersData()} locale={locale} />;
}
