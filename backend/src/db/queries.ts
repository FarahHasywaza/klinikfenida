import { Prisma } from "../generated/prisma/client";

type AuditDb = Pick<Prisma.TransactionClient, "auditLog">;

export async function archivedIds(prisma: AuditDb, entity: string) {
  const rows = await prisma.auditLog.findMany({
    where: { action: "ARCHIVE", entity, entityId: { not: null } }, select: { entityId: true },
  });
  return [...new Set(rows.flatMap(({ entityId }) => entityId === null ? [] : [entityId]))];
}

export function audit(prisma: AuditDb, userId: number | null, action: string, entity: string, entityId: number | null, detail?: string) {
  return prisma.auditLog.create({ data: { userId, action, entity, entityId, detail } });
}

export async function retryTransaction<T>(run: () => Promise<T>, retryUniqueConflict = false): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await run();
    } catch (error) {
      if (attempt >= 5 || !(error instanceof Prisma.PrismaClientKnownRequestError) ||
        (error.code !== "P2034" && !(retryUniqueConflict && error.code === "P2002"))) throw error;
    }
  }
}
