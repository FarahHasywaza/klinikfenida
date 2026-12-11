import { Hono } from "hono";
import { allowRoles, auth } from "../../middlewares/auth";
import type { AppEnv } from "../../types/context";
import { jsonError } from "../../utils/http";

export const reportsRoutes = new Hono<AppEnv>();

reportsRoutes.get("/reports/:type", auth, allowRoles("ADMIN", "CLINIC_HEAD"), async (c) => {
  const prisma = c.get("prisma");
  const type = c.req.param("type");
  const from = c.req.query("from");
  const to = c.req.query("to");
  let range: { gte: Date; lte: Date } | undefined;
  if (from !== undefined || to !== undefined) {
    const parse = (value: string | undefined) => {
      if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
      const date = new Date(value);
      return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value ? date : null;
    };
    const gte = parse(from), lte = parse(to);
    if (!gte || !lte || gte > lte) return jsonError(c, 400, "Rentang tanggal laporan tidak valid.");
    range = { gte, lte };
  }
  const registrationRelation = range ? { registrationDate: range } : undefined;

  if (type === "patients") {
    const [rows, unregistered] = await Promise.all([
      prisma.registration.findMany({ where: registrationRelation, include: { patientRelation: true, doctorRelation: true }, orderBy: { registrationDate: "desc" } }),
      range ? [] : prisma.patient.findMany({ where: { registrations: { none: {} } } }),
    ]);
    const data = [
      ...unregistered.map((p) => ({ ...patientColumns(p), jenisKelamin: p.gender, umur: p.age, telepon: p.phone, alamat: p.address, tanggalDaftar: null, penjamin: null, dokter: null })),
      ...rows.map(({ patientRelation: p, doctorRelation: d, payerType, registrationDate }) => ({
        ...patientColumns(p), jenisKelamin: p.gender, umur: p.age, telepon: p.phone, alamat: p.address,
        tanggalDaftar: registrationDate.toISOString().slice(0, 10), penjamin: payerType, dokter: d.fullName,
      })),
    ];
    return c.json({ success: true, data });
  }
  if (type === "services") {
    const rows = await prisma.examination.findMany({ where: { registrationRelation }, include: { patientRelation: true, doctorRelation: true }, orderBy: { examinationDate: "desc" } });
    const data = rows.map((e) => ({ ...patientColumns(e.patientRelation), tanggalPemeriksaan: e.examinationDate, dokter: e.doctorRelation.fullName,
      diagnosis: e.diagnosis, tindakan: e.action, terapi: e.therapy }));
    return c.json({ success: true, data });
  }
  if (type === "payments") {
    const rows = await prisma.payment.findMany({ where: { registrationRelation }, include: { registrationRelation: { include: { patientRelation: true } } }, orderBy: { createdAt: "desc" } });
    const data = rows.map(({ invoiceCode, amount, method, status, paidAt, registrationRelation: r }) => ({
      invoice: invoiceCode, namaPasien: r.patientRelation.fullName, jumlah: Number(amount), metode: method, status,
      tanggalBayar: paidAt, tanggalDaftar: r.registrationDate.toISOString().slice(0, 10),
    }));
    return c.json({ success: true, data });
  }
  if (type === "medical-records") {
    const rows = await prisma.medicalRecord.findMany({ where: { examinationRelation: { registrationRelation } },
      include: { patientRelation: true, examinationRelation: { include: { doctorRelation: true } } },
      orderBy: { examinationRelation: { examinationDate: "desc" } },
    });
    const data = rows.map(({ patientRelation: p, examinationRelation: e, verificationStatus }) => ({
      ...patientColumns(p), tanggalPemeriksaan: e.examinationDate, dokter: e.doctorRelation.fullName, diagnosis: e.diagnosis,
      hasil: e.result, tindakan: e.action, terapi: e.therapy, statusRekamMedis: verificationStatus,
    }));
    return c.json({ success: true, data });
  }
  return jsonError(c, 404, "Jenis laporan tidak ditemukan.");
});

function patientColumns(patient: { patientCode: string; fullName: string }) {
  return { kodePasien: patient.patientCode, namaPasien: patient.fullName };
}
