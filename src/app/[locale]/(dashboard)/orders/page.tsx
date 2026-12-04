import { getOrdersData } from '@/lib/orders-data';
import OrdersClient from '@/components/orders/orders-client';

export const dynamic = 'force-dynamic';

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = (await params).locale === 'mm' ? 'mm' : 'en';
  return <OrdersClient data={await getOrdersData()} locale={locale} />;
}
