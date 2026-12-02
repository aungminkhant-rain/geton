import { getPosData } from '@/lib/pos-data';
import { PosClient } from '@/components/pos/pos-client';
export const dynamic = 'force-dynamic';
export default async function PosPage({ params }: { params: Promise<{ locale: string }> }) { const data = await getPosData(); const locale = (await params).locale === 'mm' ? 'mm' : 'en'; return <PosClient data={data} locale={locale}/>; }
