import { audit } from "../../db/queries";
import { Hono } from "hono";
import { allowRoles, auth } from "../../middlewares/auth";
import type { AppEnv } from "../../types/context";
import { jsonError } from "../../utils/http";

export const prescriptionsRoutes = new Hono<AppEnv>();

prescriptionsRoutes.post("/prescriptions", auth, allowRoles("DOCTOR"), async (c) => {
  const prisma = c.get("prisma");
  const user = c.get("user");
  const body = await c.req.json().catch(() => null) as any;
  if (!body?.examinationId || !Array.isArray(body.items) || body.items.length === 0) return jsonError(c, 400, "Pilih pemeriksaan dan masukkan minimal satu obat.");
  const exam = user.doctorId && await prisma.examination.findFirst({ where: { id: Number(body.examinationId), doctorId: user.doctorId }, select: { id: true } });
  if (!exam) return jsonError(c, 404, "Pemeriksaan tidak ditemukan.");
  const existing = await prisma.prescription.findUnique({ where: { examinationId: exam.id }, select: { id: true } });
  if (existing) return jsonError(c, 409, "Resep untuk pemeriksaan ini sudah dibuat.");
  const items = body.items;
  if (items.some((item: any) => !item.drugName || !item.dose || !item.frequency || !item.duration || !item.quantity)) {
    return jsonError(c, 400, "Lengkapi seluruh data obat pada resep.");
  }
  const prescription = await prisma.prescription.create({ data: {
    examinationId: exam.id, notes: body.notes ?? null,
    prescriptionItems: { create: items.map((item: any) => ({ drugName: item.drugName, dose: item.dose,
      frequency: item.frequency, duration: item.duration, quantity: item.quantity, instructions: item.instructions ?? null })) },
  } });
  await audit(prisma, user.id, "CREATE_PRESCRIPTION", "prescriptions", prescription.id, `Pemeriksaan ${body.examinationId}`);
  return c.json({ success: true, message: "Resep berhasil disimpan.", data: { id: prescription.id } }, 201);
});

prescriptionsRoutes.get("/prescriptions", auth, allowRoles("ADMIN", "DOCTOR", "MEDICAL_RECORDS", "CLINIC_HEAD"), async (c) => {
  const prisma = c.get("prisma");
  const user = c.get("user");
  const rows = await prisma.prescription.findMany({
    where: user.role !== "DOCTOR" ? undefined : { examinationRelation: { doctorId: user.doctorId ?? { in: [] } } },
    include: { examinationRelation: { include: { doctorRelation: true, patientRelation: true } }, prescriptionItems: { select: { drugName: true, dose: true, frequency: true, duration: true, quantity: true, instructions: true } } },
    orderBy: { createdAt: "desc" },
  });
  const data = rows.map(({ id, examinationId, notes, createdAt, prescriptionItems, examinationRelation: e }) => ({
    id, examinationId, notes, createdAt, patientName: e.patientRelation.fullName, patientCode: e.patientRelation.patientCode,
    diagnosis: e.diagnosis, doctorName: e.doctorRelation.fullName, items: prescriptionItems,
  }));
  return c.json({ success: true, data });
});
