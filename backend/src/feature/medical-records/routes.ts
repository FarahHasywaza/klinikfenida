import { audit } from "../../db/queries";
import { Hono } from "hono";
import { allowRoles, auth } from "../../middlewares/auth";
import type { AppEnv } from "../../types/context";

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

medicalRecordsRoutes.patch("/medical-records/:id", auth, allowRoles("MEDICAL_RECORDS"), async (c) => {
  const prisma = c.get("prisma");
  const user = c.get("user");
  const id = Number(c.req.param("id"));
  const body = await c.req.json().catch(() => null) as any;
  const status = body?.verified ? "TERVERIFIKASI" : "BELUM_DIVERIFIKASI";
  await prisma.medicalRecord.updateMany({ where: { id }, data: { summary: body?.summary ?? null, verificationStatus: status, updatedBy: user.id, updatedAt: new Date() } });
  await audit(prisma, user.id, "VERIFY_MEDICAL_RECORD", "medical_records", id, status);
  return c.json({ success: true, message: "Rekam medis berhasil diperbarui." });
});
