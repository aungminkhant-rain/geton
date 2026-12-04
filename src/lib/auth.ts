import { cache } from 'react';
import { createBrowserClient, createServerClient } from '@supabase/ssr';
import type { CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { Role } from '@prisma/client';
import { prisma } from '@/lib/prisma';

function config(): { url: string; key: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error('Supabase environment variables are missing');
  }
  return { url, key };
}

export function createSupabaseBrowserClient() {
  const { url, key } = config();
  return createBrowserClient(url, key);
}

export async function createSupabaseServerClient() {
  const { url, key } = config();
  const cookieStore = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (
        values: Array<{ name: string; value: string; options?: CookieOptions }>,
      ) => {
        try {
          values.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          /* Server Components cannot write cookies; middleware handles token refresh. */
        }
      },
    },
  });
}

export type AuthenticatedUser = {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  branchId: string;
  branchName: string;
  branchAddress: string | null;
  branchPhone: string | null;
};

type AuthLookupResult =
  | { status: 'ok'; user: AuthenticatedUser }
  | { status: 'unauthenticated' }
  | { status: 'inactive' };

/**
 * Deduplicated per-request auth & profile loader using React `cache()`.
 * Prevents layout -> owner layout -> page -> data loader from repeating
 * identical remote Supabase Auth + Postgres user queries 4x per navigation.
 */
const resolveAuthenticatedUser = cache(async (): Promise<AuthLookupResult> => {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: 'unauthenticated' };

  const profile = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      branchId: true,
      isActive: true,
      branch: {
        select: {
          name: true,
          address: true,
          phone: true,
          isActive: true,
        },
      },
    },
  });

  if (!profile || !profile.isActive || !profile.branch.isActive) {
    return { status: 'inactive' };
  }

  return {
    status: 'ok',
    user: {
      id: profile.id,
      email: profile.email,
      fullName: profile.fullName,
      role: profile.role,
      branchId: profile.branchId,
      branchName: profile.branch.name,
      branchAddress: profile.branch.address,
      branchPhone: profile.branch.phone,
    },
  };
});

export async function requireUser(
  locale: 'en' | 'mm' = 'en',
): Promise<AuthenticatedUser> {
  const result = await resolveAuthenticatedUser();
  if (result.status === 'unauthenticated') redirect(`/${locale}/login`);
  if (result.status === 'inactive') redirect(`/${locale}/login?error=inactive`);
  return result.user;
}

export async function requireOwner(
  locale: 'en' | 'mm' = 'en',
): Promise<AuthenticatedUser> {
  const user = await requireUser(locale);
  if (user.role !== 'OWNER') redirect(`/${locale}/pos`);
  return user;
}

export function assertOwner(user: Pick<AuthenticatedUser, 'role'>): void {
  if (user.role !== 'OWNER') throw new Error('Owner access required');
}
