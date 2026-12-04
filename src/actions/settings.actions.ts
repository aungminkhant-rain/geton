'use server';

import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { assertOwner, requireOwner } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logSystemEvent } from '@/lib/audit';

const TX_OPTIONS = { maxWait: 10_000, timeout: 20_000 } as const;

export type SettingsActionResult = { ok: true } | { ok: false; error: string };

function formatError(error: unknown): string {
  if (error instanceof z.ZodError) {
    return error.issues[0]?.message ?? 'Invalid settings values.';
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') return 'A duplicate record already exists.';
    if (error.code === 'P2025') return 'Record not found.';
    if (error.code === 'P2028') return 'Request timed out. Please try again.';
  }
  if (error instanceof Error && error.message) return error.message;
  return 'Unable to save settings. Please try again.';
}

const branchProfileSchema = z.object({
  name: z.string().trim().min(1).max(120),
  address: z.string().trim().max(500).optional(),
  phone: z.string().trim().max(40).optional(),
});

const branchCreateSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{2,8}$/, 'Branch code must be 2-8 letters or digits'),
  name: z.string().trim().min(1).max(120),
  address: z.string().trim().max(500).optional(),
  phone: z.string().trim().max(40).optional(),
});

const switchBranchSchema = z.object({ branchId: z.string().uuid() });

const userSettingsSchema = z.object({
  userId: z.string().uuid(),
  fullName: z.string().trim().min(1).max(160),
  role: z.enum(['OWNER', 'STAFF']),
  branchId: z.string().uuid(),
  preferredLang: z.enum(['en', 'mm']),
  isActive: z.boolean(),
});

const languageSchema = z.object({ preferredLang: z.enum(['en', 'mm']) });

function revalidateSettingsViews(): void {
  for (const locale of ['en', 'mm'] as const) {
    revalidatePath(`/${locale}/pos`);
    revalidatePath(`/${locale}/orders`);
    revalidatePath(`/${locale}/stock`);
    revalidatePath(`/${locale}/owner/dashboard`);
    revalidatePath(`/${locale}/owner/ledger`);
    revalidatePath(`/${locale}/owner/expenses`);
    revalidatePath(`/${locale}/owner/suppliers`);
    revalidatePath(`/${locale}/owner/closing`);
    revalidatePath(`/${locale}/owner/reports`);
    revalidatePath(`/${locale}/owner/logs`);
    revalidatePath(`/${locale}/owner/settings`);
  }
  revalidatePath('/', 'layout');
}

export async function updateBranch(
  input: z.input<typeof branchProfileSchema>,
): Promise<SettingsActionResult> {
  const user = await requireOwner();
  try {
    assertOwner(user);
    const data = branchProfileSchema.parse(input);

    await prisma.$transaction(async (tx) => {
      const branch = await tx.branch.update({
        where: { id: user.branchId },
        data: {
          name: data.name,
          address: data.address?.trim() ? data.address.trim() : null,
          phone: data.phone?.trim() ? data.phone.trim() : null,
        },
      });

      await logSystemEvent(tx, {
        branchId: branch.id,
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'BRANCH_UPDATED',
        entityType: 'BRANCH',
        entityId: branch.id,
        summary: `Updated branch profile ${branch.name}`,
        metadata: {
          name: branch.name,
          address: branch.address,
          phone: branch.phone,
        },
      });
    }, TX_OPTIONS);

    revalidateSettingsViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}

export async function createBranch(
  input: z.input<typeof branchCreateSchema>,
): Promise<SettingsActionResult> {
  const user = await requireOwner();
  try {
    assertOwner(user);
    const data = branchCreateSchema.parse(input);

    await prisma.$transaction(async (tx) => {
      const existing = await tx.branch.findUnique({
        where: { code: data.code },
        select: { id: true },
      });
      if (existing) throw new Error('A branch with this code already exists.');

      const branch = await tx.branch.create({
        data: {
          code: data.code,
          name: data.name,
          address: data.address?.trim() ? data.address.trim() : null,
          phone: data.phone?.trim() ? data.phone.trim() : null,
        },
      });

      await logSystemEvent(tx, {
        branchId: branch.id,
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'BRANCH_CREATED',
        entityType: 'BRANCH',
        entityId: branch.id,
        summary: `Created branch ${branch.name} (${branch.code})`,
        metadata: {
          code: branch.code,
          name: branch.name,
          address: branch.address,
          phone: branch.phone,
        },
      });
    }, TX_OPTIONS);

    revalidateSettingsViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}

export async function switchActiveBranch(
  input: z.input<typeof switchBranchSchema>,
): Promise<SettingsActionResult> {
  const user = await requireOwner();
  try {
    assertOwner(user);
    const data = switchBranchSchema.parse(input);

    await prisma.$transaction(async (tx) => {
      if (data.branchId === user.branchId) {
        throw new Error('This branch is already active.');
      }

      const branch = await tx.branch.findUnique({
        where: { id: data.branchId },
        select: { id: true, name: true, isActive: true },
      });
      if (!branch) throw new Error('Branch not found.');
      if (!branch.isActive) throw new Error('This branch is inactive.');

      const previous = await tx.branch.findUnique({
        where: { id: user.branchId },
        select: { name: true },
      });

      await tx.user.update({
        where: { id: user.id },
        data: { branchId: branch.id },
      });

      await logSystemEvent(tx, {
        branchId: branch.id,
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'BRANCH_SWITCHED',
        entityType: 'BRANCH',
        entityId: branch.id,
        summary: `Switched active branch to ${branch.name}`,
        metadata: {
          fromBranchId: user.branchId,
          fromBranchName: previous?.name ?? null,
          toBranchId: branch.id,
          toBranchName: branch.name,
        },
      });
    }, TX_OPTIONS);

    revalidateSettingsViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}

export async function updateUserSettings(
  input: z.input<typeof userSettingsSchema>,
): Promise<SettingsActionResult> {
  const user = await requireOwner();
  try {
    assertOwner(user);
    const data = userSettingsSchema.parse(input);

    await prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({
        where: { id: data.userId },
        include: { branch: true },
      });
      if (!target) throw new Error('User not found.');

      if (target.id === user.id && (data.role !== 'OWNER' || !data.isActive)) {
        throw new Error(
          'You cannot deactivate or demote your own owner account.',
        );
      }

      const removesActiveOwner =
        target.role === 'OWNER' &&
        target.isActive &&
        (data.role !== 'OWNER' || !data.isActive);

      if (removesActiveOwner) {
        const activeOwners = await tx.user.count({
          where: { role: 'OWNER', isActive: true },
        });
        if (activeOwners <= 1) {
          throw new Error('At least one active OWNER must remain.');
        }
      }

      const branch = await tx.branch.findUnique({
        where: { id: data.branchId },
        select: { id: true, isActive: true },
      });
      if (!branch) throw new Error('Branch not found.');
      if (!branch.isActive) throw new Error('Cannot assign an inactive branch.');

      const updated = await tx.user.update({
        where: { id: target.id },
        data: {
          fullName: data.fullName,
          role: data.role,
          branchId: data.branchId,
          preferredLang: data.preferredLang,
          isActive: data.isActive,
        },
      });

      await logSystemEvent(tx, {
        branchId: branch.id,
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'USER_UPDATED',
        entityType: 'USER',
        entityId: updated.id,
        summary: `Updated team member ${updated.fullName}`,
        metadata: {
          email: updated.email,
          previousRole: target.role,
          role: updated.role,
          previousBranchId: target.branchId,
          branchId: updated.branchId,
          previousPreferredLang: target.preferredLang,
          preferredLang: updated.preferredLang,
          previousIsActive: target.isActive,
          isActive: updated.isActive,
        },
      });
    }, TX_OPTIONS);

    revalidateSettingsViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}

export async function updatePreferredLanguage(
  input: z.input<typeof languageSchema>,
): Promise<SettingsActionResult> {
  const user = await requireOwner();
  try {
    assertOwner(user);
    const data = languageSchema.parse(input);

    await prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: user.id },
        data: { preferredLang: data.preferredLang },
      });

      await logSystemEvent(tx, {
        branchId: updated.branchId,
        actorUserId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'USER_UPDATED',
        entityType: 'USER',
        entityId: updated.id,
        summary: `Set preferred language to ${data.preferredLang}`,
        metadata: { preferredLang: data.preferredLang },
      });
    }, TX_OPTIONS);

    revalidateSettingsViews();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: formatError(error) };
  }
}
