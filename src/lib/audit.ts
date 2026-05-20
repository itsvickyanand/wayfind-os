import { prisma } from "@/lib/prisma";

export async function audit(
  userId: string | undefined,
  action: string,
  entity: string,
  entityId?: string,
  metadata?: unknown,
) {
  await prisma.auditLog.create({
    data: {
      userId: userId ?? null,
      action,
      entity,
      entityId: entityId ?? null,
      metadata: metadata ? JSON.stringify(metadata) : null,
    },
  });
}
