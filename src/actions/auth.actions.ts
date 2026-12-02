'use server';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logSystemEvent } from '@/lib/audit';

export async function loginAction(formData: FormData): Promise<void> { const email = String(formData.get('email') ?? ''); const password = String(formData.get('password') ?? ''); const supabase = await createSupabaseServerClient(); const { data, error } = await supabase.auth.signInWithPassword({ email, password }); if (error || !data.user) redirect('/en/login?error=invalid'); const profile = await prisma.user.findUnique({ where: { id: data.user.id }, include: { branch: true } }); if (profile) await logSystemEvent(prisma, { branchId: profile.branchId, actorUserId: profile.id, actorName: profile.fullName, actorRole: profile.role, action: 'AUTH_LOGIN', entityType: 'AUTH', entityId: profile.id, summary: `${profile.fullName} signed in` }); redirect('/en'); }
export async function logoutAction(): Promise<void> { const supabase = await createSupabaseServerClient(); const { data: { user } } = await supabase.auth.getUser(); if (user) { const profile = await prisma.user.findUnique({ where: { id: user.id } }); if (profile) await logSystemEvent(prisma, { branchId: profile.branchId, actorUserId: profile.id, actorName: profile.fullName, actorRole: profile.role, action: 'AUTH_LOGOUT', entityType: 'AUTH', entityId: profile.id, summary: `${profile.fullName} signed out` }); } await supabase.auth.signOut(); redirect('/en/login'); }
