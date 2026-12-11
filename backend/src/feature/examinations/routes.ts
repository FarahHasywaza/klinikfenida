import { Hono } from "hono";
import { allowRoles, auth } from "../../middlewares/auth";
import type { AppEnv } from "../../types/context";
import { jsonError } from "../../utils/http";

export const examinationsRoutes = new Hono<AppEnv>();

examinationsRoutes.post("/examinations", auth, allowRoles("DOCTOR"), async (c) => {
  const prisma = c.get("prisma");
  const user = c.get("user");
  if (!user.doctorId) return jsonError(c, 403, "Akun dokter belum terhubung dengan profil dokter.");
  const body = await c.req.json().catch(() => null) as any;
  if (!body?.registrationId || !body?.result || !body?.diagnosis || !body?.action) return jsonError(c, 400, "Hasil pemeriksaan, diagnosis, dan tindakan wajib diisi.");
  const prescriptionItems = Array.isArray(body.prescription?.items) ? body.prescription.items : [];
  if (prescriptionItems.some((item: any) => !item.drugName || !item.dose || !item.frequency || !item.duration || !item.quantity)) return jsonError(c, 400, "Lengkapi nama obat, dosis, frekuensi, durasi, dan jumlah pada setiap item resep.");
  if (body.referral && (!body.referral.destination || !body.referral.reason)) return jsonError(c, 400, "Tujuan dan alasan rujukan wajib diisi.");
  const registration = await prisma.registration.findUnique({ where: { id: Number(body.registrationId) },
    select: { id: true, patientId: true, doctorId: true, examinations: { select: { id: true } } },
  });
  if (!registration || registration.doctorId !== user.doctorId) return jsonError(c, 404, "Pendaftaran tidak ditemukan pada daftar dokter ini.");
  if (registration.examinations) return jsonError(c, 409, "Pemeriksaan untuk pendaftaran ini sudah dicatat.");

  try {
    const examinationId = await prisma.$transaction(async (tx) => {
      const { count } = await tx.registration.updateMany({
        where: { id: registration.id, doctorId: user.doctorId!, status: { in: ["MENUNGGU", "DIKONFIRMASI"] }, examinations: null },
        data: { status: "SELESAI" },
      });
      if (!count) return null;
      const exam = await tx.examination.create({ data: {
        registrationId: registration.id, patientId: registration.patientId, doctorId: user.doctorId!,
        result: body.result, diagnosis: body.diagnosis, action: body.action, therapy: body.therapy ?? null,
      } });
      await tx.medicalRecord.create({ data: { patientId: registration.patientId, examinationId: exam.id,
        summary: `Diagnosis: ${body.diagnosis}. Tindakan: ${body.action}.` } });
      await tx.queue.updateMany({ where: { registrationId: registration.id }, data: { status: "SELESAI" } });
      await tx.payment.updateMany({ where: { registrationId: registration.id }, data: { examinationId: exam.id } });
      if (prescriptionItems.length) {
        await tx.prescription.create({ data: { examinationId: exam.id, notes: body.prescription?.notes ?? null,
          prescriptionItems: { create: prescriptionItems.map((item: any) => ({ drugName: item.drugName, dose: item.dose,
            frequency: item.frequency, duration: item.duration, quantity: item.quantity, instructions: item.instructions ?? null })) } } });
      }
      if (body.referral) {
        const referral = await tx.referral.create({ data: { examinationId: exam.id, destination: body.referral.destination,
          reason: body.referral.reason, notes: body.referral.notes ?? null, status: "DITERBITKAN" } });
        await tx.auditLog.create({ data: { userId: user.id, action: "CREATE_REFERRAL", entity: "referrals",
          entityId: referral.id, detail: `Pemeriksaan ${exam.id}` } });
      }
      await tx.auditLog.create({ data: { userId: user.id, action: "CREATE_EXAMINATION", entity: "examinations",
        entityId: exam.id, detail: `Pendaftaran ${registration.id}` } });
      return exam.id;
    });
    if (examinationId === null) return jsonError(c, 409, "Pendaftaran dibatalkan atau tidak lagi dapat diperiksa.");
    return c.json({ success: true, message: "Pemeriksaan, rekam medis, dan data tindak lanjut berhasil disimpan.", data: { id: examinationId } }, 201);
  } catch (error) {
    console.error(error);
    return jsonError(c, 500, "Pemeriksaan belum dapat disimpan. Silakan periksa kembali dan coba lagi.");
  }
});

examinationsRoutes.get("/examinations", auth, allowRoles("ADMIN", "DOCTOR", "MEDICAL_RECORDS", "CLINIC_HEAD"), async (c) => {
  const prisma = c.get("prisma");
  const user = c.get("user");
  const rows = await prisma.examination.findMany({
    where: user.role !== "DOCTOR" ? undefined : { doctorId: user.doctorId ?? { in: [] } },
    include: { patientRelation: true, doctorRelation: true }, orderBy: { examinationDate: "desc" }, take: 500,
  });
  const data = rows.map(({ id, registrationId, examinationDate, result, diagnosis, action, therapy, patientRelation: p, doctorRelation: d }) => ({
    id, registrationId, examinationDate, result, diagnosis, action, therapy, patientCode: p.patientCode, patientName: p.fullName, age: p.age, gender: p.gender, doctorName: d.fullName,
  }));
  return c.json({ success: true, data });
});
