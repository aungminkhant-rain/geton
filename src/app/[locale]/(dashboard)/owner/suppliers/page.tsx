import { getSupplierData } from '@/lib/supplier-data';
import SuppliersClient from '@/components/owner/suppliers-client';
export default async function Page({ params }: { params: Promise<{ locale: 'en'|'mm' }> }) { const { locale } = await params; return <SuppliersClient data={await getSupplierData()} locale={locale}/>; }
