import { audit } from "../../db/queries";
import { Hono } from "hono";
import { allowRoles, auth } from "../../middlewares/auth";
import type { AppEnv } from "../../types/context";
import { z } from "zod";
import { jsonError } from "../../utils/http";

export const medicalRecordsRoutes = new Hono<AppEnv>();

medicalRecordsRoutes.get("/medical-records", auth, allowRoles("ADMIN", "DOCTOR", "MEDICAL_RECORDS", "CLINIC_HEAD"), async (c) => {
  const prisma = c.get("prisma");
  const user = c.get("user");
  const rows = await prisma.medicalRecord.findMany({
    where: user.role !== "DOCTOR" ? undefined : { examinationRelation: { doctorId: user.doctorId ?? { in: [] } } },
    include: { examinationRelation: { include: { doctorRelation: true } }, patientRelation: true },
    orderBy: { createdAt: "desc" }, take: 500,
  });
  const data = rows.map(({ id, summary, verificationStatus, createdAt, patientRelation: p, examinationRelation: e }) => ({
    id, summary, verificationStatus, createdAt, patientId: p.id, patientCode: p.patientCode, patientName: p.fullName, age: p.age,
    examinationId: e.id, diagnosis: e.diagnosis, result: e.result, action: e.action, therapy: e.therapy, examinationDate: e.examinationDate, doctorName: e.doctorRelation.fullName,
  }));
  return c.json({ success: true, data });
});

const recordChanges = z.object({ verified: z.boolean().optional(), summary: z.string().nullable().optional() })
  .refine(({ verified, summary }) => verified !== undefined || summary !== undefined);

medicalRecordsRoutes.patch("/medical-records/:id", auth, allowRoles("MEDICAL_RECORDS"), async (c) => {
  const prisma = c.get("prisma");
  const user = c.get("user");
  const id = Number(c.req.param("id"));
  if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) return jsonError(c, 400, "ID rekam medis tidak valid.");
  const changes = recordChanges.safeParse(await c.req.json().catch(() => null));
  if (!changes.success) return jsonError(c, 400, "Data rekam medis tidak valid.");
  const { verified, summary } = changes.data;
  const status = verified === undefined ? undefined : verified ? "TERVERIFIKASI" : "BELUM_DIVERIFIKASI";
  const found = await prisma.$transaction(async (tx) => {
    const { count } = await tx.medicalRecord.updateMany({ where: { id }, data: { summary, verificationStatus: status, updatedBy: user.id, updatedAt: new Date() } });
    if (!count) return false;
    await audit(tx, user.id, status === undefined ? "UPDATE" : "VERIFY_MEDICAL_RECORD", "medical_records", id, status ?? "Memperbarui ringkasan rekam medis");
    return true;
  });
  if (!found) return jsonError(c, 404, "Rekam medis tidak ditemukan.");
  return c.json({ success: true, message: "Rekam medis berhasil diperbarui." });
});
