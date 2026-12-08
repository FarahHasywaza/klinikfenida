import { Hono } from "hono";
import { allowRoles, auth } from "../../middlewares/auth";
import type { AppEnv } from "../../types/context";
import { jsonError } from "../../utils/http";

import { archivedIds, audit, retryTransaction } from "../../db/queries";

export const archiveRoutes = new Hono<AppEnv>();

const archiveTargets = {
  patients: "data pasien",
  registrations: "data pendaftaran",
  queues: "data antrean",
  payments: "data pembayaran",
} as const;

archiveRoutes.patch("/patients/:id/archive", auth, allowRoles("ADMIN"), async (c) => {
  const prisma = c.get("prisma");
  const id = Number(c.req.param("id"));
  const body = await c.req.json().catch(() => null);
  if (!Number.isSafeInteger(id) || id <= 0) return jsonError(c, 400, "ID pasien tidak valid.");
  if (body?.archived !== true) return jsonError(c, 400, "Konfirmasi pengarsipan pasien tidak valid.");

  const userId = c.get("user").id;
  const result = await retryTransaction(() => prisma.$transaction(async (tx) => {
    const patient = await tx.patient.findUnique({ where: { id }, select: { id: true } });
    if (!patient) return "missing";
    const prior = await tx.auditLog.findFirst({ where: { action: "ARCHIVE", entity: "patients", entityId: id }, select: { id: true } });
    if (prior) return "archived";
    await audit(tx, userId, "ARCHIVE", "patients", id, "Pasien diarsipkan oleh Admin. Riwayat medis tetap disimpan.");
    return "ok";
  }, { isolationLevel: "Serializable" }));
  if (result === "missing") return jsonError(c, 404, "Pasien tidak ditemukan.");
  if (result === "archived") return jsonError(c, 409, "Pasien sudah diarsipkan sebelumnya.");
  return c.json({ success: true, message: "Pasien berhasil diarsipkan. Riwayat medis tidak dihapus." });
});

archiveRoutes.patch("/:entity/archive-all", auth, allowRoles("ADMIN"), async (c) => {
  const prisma = c.get("prisma");
  const entity = c.req.param("entity") as keyof typeof archiveTargets;
  if (!Object.hasOwn(archiveTargets, entity)) return jsonError(c, 404, "Tabel yang diminta tidak dapat diarsipkan.");
  const label = archiveTargets[entity];
  const body = await c.req.json().catch(() => null);
  if (body?.archived !== true) return jsonError(c, 400, "Konfirmasi Clear All tidak valid.");

  const userId = c.get("user").id;
  const detail = "Clear All: " + label + " diarsipkan oleh Admin. Data tidak dihapus permanen.";
  const count = await retryTransaction(() => prisma.$transaction(async (tx) => {
    const existing = new Set(await archivedIds(tx, entity));
    const select = { id: true } as const;
    const rows = await (entity === "patients" ? tx.patient.findMany({ select })
      : entity === "registrations" ? tx.registration.findMany({ select })
      : entity === "queues" ? tx.queue.findMany({ select })
      : tx.payment.findMany({ select }));
    const data = rows.filter(({ id }) => !existing.has(id)).map(({ id }) => ({ userId, action: "ARCHIVE", entity, entityId: id, detail }));
    return data.length ? (await tx.auditLog.createMany({ data })).count : 0;
  }, { isolationLevel: "Serializable" }));
  return c.json({ success: true, message: count + " " + label + " berhasil diarsipkan. Data tidak dihapus permanen.", data: { archivedCount: count } });
});
