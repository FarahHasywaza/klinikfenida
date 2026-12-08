import { audit } from "../../db/queries";
import { Hono } from "hono";
import { allowRoles, auth } from "../../middlewares/auth";
import type { AppEnv } from "../../types/context";
import { jsonError } from "../../utils/http";

export const referralsRoutes = new Hono<AppEnv>();

referralsRoutes.post("/referrals", auth, allowRoles("DOCTOR"), async (c) => {
  const prisma = c.get("prisma");
  const user = c.get("user");
  const body = await c.req.json().catch(() => null) as any;
  if (!body?.examinationId || !body?.destination || !body?.reason) return jsonError(c, 400, "Tujuan dan alasan rujukan wajib diisi.");
  const exam = user.doctorId && await prisma.examination.findFirst({ where: { id: Number(body.examinationId), doctorId: user.doctorId }, select: { id: true } });
  if (!exam) return jsonError(c, 404, "Pemeriksaan tidak ditemukan.");
  const result = await prisma.referral.create({ data: { examinationId: exam.id, destination: body.destination, reason: body.reason, notes: body.notes ?? null, status: "DITERBITKAN" } });
  await audit(prisma, user.id, "CREATE_REFERRAL", "referrals", result.id, `Pemeriksaan ${body.examinationId}`);
  return c.json({ success: true, message: "Surat rujukan berhasil dibuat.", data: { id: result.id } }, 201);
});

referralsRoutes.get("/referrals", auth, allowRoles("ADMIN", "DOCTOR", "MEDICAL_RECORDS", "CLINIC_HEAD"), async (c) => {
  const prisma = c.get("prisma");
  const user = c.get("user");
  const rows = await prisma.referral.findMany({
    where: user.role !== "DOCTOR" ? undefined : { examinationRelation: { doctorId: user.doctorId ?? { in: [] } } },
    include: { examinationRelation: { include: { doctorRelation: true, patientRelation: true } } },
    orderBy: { createdAt: "desc" },
  });
  const data = rows.map(({ id, destination, reason, notes, status, createdAt, examinationRelation: e }) => ({
    id, destination, reason, notes, status, createdAt, patientName: e.patientRelation.fullName, patientCode: e.patientRelation.patientCode,
    doctorName: e.doctorRelation.fullName, diagnosis: e.diagnosis,
  }));
  return c.json({ success: true, data });
});
