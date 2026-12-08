import { Hono } from "hono";
import { allowRoles, auth } from "../../middlewares/auth";
import type { AppEnv } from "../../types/context";

export const auditLogsRoutes = new Hono<AppEnv>();

auditLogsRoutes.get("/audit-logs", auth, allowRoles("ADMIN", "CLINIC_HEAD"), async (c) => {
  const prisma = c.get("prisma");
  const rows = await prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 200,
    select: { id: true, action: true, entity: true, entityId: true, detail: true, createdAt: true, userRelation: { select: { fullName: true } } },
  });
  const data = rows.map(({ userRelation, ...row }) => ({ ...row, userName: userRelation?.fullName ?? null }));
  return c.json({ success: true, data });
});
