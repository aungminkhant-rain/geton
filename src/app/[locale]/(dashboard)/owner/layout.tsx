import { assertOwner, requireOwner } from '@/lib/auth';

export default async function OwnerLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const locale = (await params).locale === 'mm' ? 'mm' : 'en';
  const user = await requireOwner(locale);
  assertOwner(user);
  return children;
}
