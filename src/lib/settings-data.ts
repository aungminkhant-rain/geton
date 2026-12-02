import 'server-only';
import { assertOwner, requireOwner } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export type SettingsBranch = {
  id: string;
  code: string;
  name: string;
  address: string;
  phone: string;
  isActive: boolean;
  userCount: number;
};

export type SettingsUser = {
  id: string;
  fullName: string;
  email: string;
  role: 'OWNER' | 'STAFF';
  branchId: string;
  branchName: string;
  preferredLang: 'en' | 'mm';
  isActive: boolean;
  isSelf: boolean;
};

export type SettingsData = {
  currentUserId: string;
  currentBranchId: string;
  branch: SettingsBranch;
  branches: SettingsBranch[];
  users: SettingsUser[];
  activeOwnerCount: number;
};

export async function getSettingsData(): Promise<SettingsData> {
  const user = await requireOwner();
  assertOwner(user);

  const [branches, users, activeOwnerCount] = await Promise.all([
    prisma.branch.findMany({
      include: { _count: { select: { users: true } } },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.user.findMany({
      include: { branch: true },
      orderBy: [{ role: 'asc' }, { fullName: 'asc' }],
    }),
    prisma.user.count({ where: { role: 'OWNER', isActive: true } }),
  ]);

  const branchesDto: SettingsBranch[] = branches.map((branch) => ({
    id: branch.id,
    code: branch.code,
    name: branch.name,
    address: branch.address ?? '',
    phone: branch.phone ?? '',
    isActive: branch.isActive,
    userCount: branch._count.users,
  }));

  const current = branchesDto.find((branch) => branch.id === user.branchId);
  if (!current) throw new Error('The active branch could not be found.');

  return {
    currentUserId: user.id,
    currentBranchId: user.branchId,
    branch: current,
    branches: branchesDto,
    users: users.map((row) => ({
      id: row.id,
      fullName: row.fullName,
      email: row.email,
      role: row.role,
      branchId: row.branchId,
      branchName: row.branch.name,
      preferredLang: row.preferredLang,
      isActive: row.isActive,
      isSelf: row.id === user.id,
    })),
    activeOwnerCount,
  };
}
