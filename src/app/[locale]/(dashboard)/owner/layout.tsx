import { assertOwner, requireOwner } from '@/lib/auth';

export default async function OwnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireOwner();
  assertOwner(user);
  return children;
}
