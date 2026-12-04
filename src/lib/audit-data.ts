import 'server-only';
import { assertOwner, requireOwner } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export type AuditRow = {
  id: string;
  createdAt: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  metadata: unknown;
};

export async function getAuditLogs(): Promise<AuditRow[]> {
  const user = await requireOwner();
  assertOwner(user);
  const rows = await prisma.auditLog.findMany({
    where: { branchId: user.branchId },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  return rows.map((row) => ({
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    actorName: row.actorName,
    actorRole: row.actorRole,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    summary: row.summary,
    metadata: row.metadata,
  }));
}
