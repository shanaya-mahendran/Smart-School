import { prisma } from "@/lib/prisma";

export interface AuditInput {
  actorId?: string | null;
  actorName?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  reason?: string | null;
  meta?: any;
}

/** Write an audit record. Never throws: an audit failure must not hide the main result. */
export async function writeAuditLog(entry: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: entry.actorId ?? null,
        actorName: entry.actorName ?? null,
        action: entry.action,
        entity: entry.entity,
        entityId: entry.entityId ?? null,
        reason: entry.reason ?? null,
        meta: entry.meta === undefined ? undefined : (entry.meta as any),
      },
    });
  } catch (error) {
    console.error("Audit log failed:", error);
  }
}
