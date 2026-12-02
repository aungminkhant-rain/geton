import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
export default async function LocaleHome() { const user = await requireUser(); redirect(user.role === 'OWNER' ? '/en/owner/dashboard' : '/en/pos'); }
