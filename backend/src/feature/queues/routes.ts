import { archivedIds, audit } from "../../db/queries";
import { Hono } from "hono";
import { allowRoles, auth } from "../../middlewares/auth";
import type { AppEnv } from "../../types/context";
import { todayJakarta } from "../../utils/date";
import { jsonError } from "../../utils/http";

export const queuesRoutes = new Hono<AppEnv>();

queuesRoutes.get("/queues", auth, allowRoles("ADMIN", "DOCTOR", "CLINIC_HEAD"), async (c) => {
  const prisma = c.get("prisma");
  const user = c.get("user");
  const requestedDate = c.req.query("date");

  // Dokter secara default melihat antrean seluruh tanggal.
  // Admin dan Kepala Klinik secara default melihat antrean hari ini.
  const range = c.req.query("range") ?? (user.role === "DOCTOR" ? "all" : "today");

  const today = new Date(todayJakarta());
  const day = requestedDate ? new Date(requestedDate) : null;
  if (requestedDate && (!/^\d{4}-\d{2}-\d{2}$/.test(requestedDate) || !day || !Number.isFinite(+day) || day.toISOString().slice(0, 10) !== requestedDate)) {
    return jsonError(c, 400, "Format tanggal harus YYYY-MM-DD.");
  }
  if (!day && !["today", "upcoming", "all"].includes(range)) return jsonError(c, 400, "Filter antrean tidak valid.");
  if (user.role === "DOCTOR" && !user.doctorId) {
    return jsonError(c, 403, "Akun dokter belum terhubung dengan profil dokter. Hubungi administrator.");
  }
  const rows = await prisma.queue.findMany({
    where: {
      id: { notIn: await archivedIds(prisma, "queues") },
      queueDate: day ?? (range === "today" ? today : range === "upcoming" ? { gte: today } : undefined),
      registrationRelation: user.role === "DOCTOR" ? { doctorId: user.doctorId!, status: { in: ["MENUNGGU", "DIKONFIRMASI", "SELESAI"] } } : undefined,
    },
    include: { registrationRelation: { include: { patientRelation: true, doctorRelation: true } } },
    orderBy: [{ queueDate: "asc" }, { prefix: "asc" }, { id: "asc" }],
  });
  rows.sort((a, b) => +a.queueDate - +b.queueDate || a.prefix.localeCompare(b.prefix) ||
    Number(a.queueNumber.split("-")[1]) - Number(b.queueNumber.split("-")[1]) || a.id - b.id);
  const data = rows.map(({ id, queueNumber, queueDate, status, calledAt, registrationRelation: r }) => ({
    id, queueNumber, queueDate: queueDate.toISOString().slice(0, 10), status, calledAt, registrationId: r.id,
    registrationCode: r.registrationCode, doctorId: r.doctorId, registrationStatus: r.status, complaint: r.complaint, payerType: r.payerType,
    patientCode: r.patientRelation.patientCode, patientName: r.patientRelation.fullName, gender: r.patientRelation.gender,
    age: r.patientRelation.age, phone: r.patientRelation.phone, doctorName: r.doctorRelation.fullName, specialty: r.doctorRelation.specialty,
  }));

  return c.json({ success: true, data });
});

queuesRoutes.patch("/queues/:id", auth, allowRoles("ADMIN"), async (c) => {
  const prisma = c.get("prisma");
  const id = Number(c.req.param("id"));
  const body = await c.req.json().catch(() => null) as any;
  const allowed = ["MENUNGGU", "DIPANGGIL", "DIPERIKSA", "SELESAI", "DILEWATI"];
  if (!allowed.includes(body?.status)) return jsonError(c, 400, "Status antrean tidak valid.");
  const userId = c.get("user").id;
  const found = await prisma.$transaction(async (tx) => {
    const { count } = await tx.queue.updateMany({ where: { id }, data: { status: body.status, calledAt: body.status === "DIPANGGIL" ? new Date() : undefined } });
    if (!count) return false;
    await audit(tx, userId, "UPDATE_STATUS", "queues", id, `Status antrean menjadi ${body.status}`);
    return true;
  });
  if (!found) return jsonError(c, 404, "Antrean tidak ditemukan.");
  return c.json({ success: true, message: "Status antrean diperbarui." });
});
