import type { Prisma, PrismaClient, Role } from '@prisma/client';

export type AuditEvent = {
  branchId: string;
  actorUserId: string;
  actorName: string;
  actorRole: Role;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Prisma.InputJsonValue | null;
};

export async function logSystemEvent(db: Prisma.TransactionClient | PrismaClient, event: AuditEvent): Promise<void> {
  await db.auditLog.create({ data: { branchId: event.branchId, actorUserId: event.actorUserId, actorName: event.actorName, actorRole: event.actorRole, action: event.action, entityType: event.entityType, entityId: event.entityId ?? null, summary: event.summary, metadata: event.metadata ?? undefined } });
}
