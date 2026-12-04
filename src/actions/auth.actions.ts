'use server';

import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logSystemEvent } from '@/lib/audit';

function safeLocale(value: FormDataEntryValue | null): 'en' | 'mm' {
  return value === 'mm' ? 'mm' : 'en';
}

function safeNextPath(value: FormDataEntryValue | null): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!/^\/(en|mm)(?:\/[^/\s].*)?$/.test(trimmed)) return null;
  if (trimmed.includes('//') || /^\/(en|mm)\/login(?:\/|\?|$)/.test(trimmed)) {
    return null;
  }
  return trimmed;
}

export async function loginAction(formData: FormData): Promise<void> {
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const locale = safeLocale(formData.get('locale'));
  const nextPath = safeNextPath(formData.get('next'));

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    const query = new URLSearchParams({ error: 'invalid' });
    if (nextPath) query.set('next', nextPath);
    redirect(`/${locale}/login?${query.toString()}`);
  }

  const profile = await prisma.user.findUnique({
    where: { id: data.user.id },
    include: { branch: true },
  });

  if (!profile || !profile.isActive || !profile.branch.isActive) {
    await supabase.auth.signOut();
    redirect(`/${locale}/login?error=inactive`);
  }

  await logSystemEvent(prisma, {
    branchId: profile.branchId,
    actorUserId: profile.id,
    actorName: profile.fullName,
    actorRole: profile.role,
    action: 'AUTH_LOGIN',
    entityType: 'AUTH',
    entityId: profile.id,
    summary: `${profile.fullName} signed in`,
  });

  if (nextPath) {
    redirect(nextPath);
  }
  redirect(`/${profile.preferredLang}`);
}

export async function logoutAction(formData?: FormData): Promise<void> {
  const locale = safeLocale(formData?.get('locale') ?? null);
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const profile = await prisma.user.findUnique({ where: { id: user.id } });
    if (profile) {
      await logSystemEvent(prisma, {
        branchId: profile.branchId,
        actorUserId: profile.id,
        actorName: profile.fullName,
        actorRole: profile.role,
        action: 'AUTH_LOGOUT',
        entityType: 'AUTH',
        entityId: profile.id,
        summary: `${profile.fullName} signed out`,
      });
    }
  }

  await supabase.auth.signOut();
  redirect(`/${locale}/login`);
}
