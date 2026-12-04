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

export async function logSystemEvent(
  db: Prisma.TransactionClient | PrismaClient,
  event: AuditEvent,
): Promise<void> {
  await db.auditLog.create({
    data: {
      branchId: event.branchId,
      actorUserId: event.actorUserId,
      actorName: event.actorName.slice(0, 160),
      actorRole: event.actorRole,
      action: event.action.slice(0, 80),
      entityType: event.entityType.slice(0, 40),
      entityId: event.entityId ? event.entityId.slice(0, 80) : null,
      summary: event.summary.slice(0, 500),
      metadata: event.metadata ?? undefined,
    },
  });
}
