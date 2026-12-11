import { archivedIds, audit, retryTransaction } from "../../db/queries";
import { Hono } from "hono";
import { allowRoles, auth } from "../../middlewares/auth";
import type { AppEnv } from "../../types/context";
import { todayJakarta } from "../../utils/date";
import { jsonError } from "../../utils/http";

export const registrationsRoutes = new Hono<AppEnv>();

function code(prefix: string) {
  const stamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(2, 12);
  const random = crypto.randomUUID().slice(0, 6).toUpperCase();
  return `${prefix}-${stamp}-${random}`;
}

registrationsRoutes.post("/public/registrations", async (c) => {
  const prisma = c.get("prisma");
  const body = await c.req.json().catch(() => null) as any;
  const required = ["registrationDate", "name", "gender", "age", "address", "phone", "complaint", "doctorId", "payerType"];
  if (!body || required.some((key) => body[key] === undefined || body[key] === null || body[key] === "")) return jsonError(c, 400, "Lengkapi seluruh data wajib sebelum mengirim pendaftaran.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(body.registrationDate))) return jsonError(c, 400, "Tanggal pendaftaran tidak valid.");
  if (!Number.isInteger(Number(body.age)) || Number(body.age) < 0 || Number(body.age) > 120) return jsonError(c, 400, "Umur harus berupa angka 0 sampai 120 tahun.");
  if (!["LAKI_LAKI", "PEREMPUAN"].includes(body.gender)) return jsonError(c, 400, "Jenis kelamin tidak valid.");
  if (!["BPJS", "UMUM", "ASURANSI_LAIN"].includes(body.payerType)) return jsonError(c, 400, "Jenis pembayaran tidak valid.");
  const date = String(body.registrationDate);
  const [year, month, day] = date.split("-").map(Number);
  const parsedDate = new Date(Date.UTC(year, month - 1, day));
  if (
    parsedDate.getUTCFullYear() !== year ||
    parsedDate.getUTCMonth() !== month - 1 ||
    parsedDate.getUTCDate() !== day
  ) {
    return jsonError(c, 400, "Tanggal kunjungan tidak valid.");
  }
  if (date < todayJakarta()) return jsonError(c, 400, "Tanggal pendaftaran tidak boleh mendahului tanggal hari ini.");
  if (body.payerType === "ASURANSI_LAIN" && !String(body.insurerName ?? "").trim()) return jsonError(c, 400, "Nama asuransi wajib diisi untuk kategori asuransi lain.");
  const doctorId = Number(body.doctorId);
  if (!Number.isInteger(doctorId) || doctorId <= 0) return jsonError(c, 400, "Dokter tujuan tidak valid.");
  const doctor = await prisma.doctor.findUnique({ where: { id: doctorId }, select: { specialty: true, isActive: true } });
  if (!doctor?.isActive) return jsonError(c, 404, "Dokter tidak ditemukan atau tidak aktif.");
  // Pendaftaran boleh dilakukan kapan saja untuk hari ini atau tanggal mendatang.
  // Ketersediaan hari/jam praktik dikonfirmasi petugas klinik, bukan dibatasi saat mengisi formulir.

  try {
    const data = await retryTransaction(() => prisma.$transaction(async (tx) => {
      const patientCode = code("PSN");
      const registrationCode = code("REG");
      const patient = await tx.patient.create({ data: {
        patientCode, fullName: String(body.name).trim(), gender: body.gender, age: Number(body.age),
        phone: String(body.phone).trim(), address: String(body.address).trim(),
      } });
      const registration = await tx.registration.create({ data: {
        registrationCode, patientId: patient.id, doctorId, registrationDate: parsedDate,
        complaint: String(body.complaint).trim(), payerType: body.payerType,
        insurerName: body.payerType === "ASURANSI_LAIN" ? (body.insurerName || null) : null,
      } });
      const prefix = doctor.specialty.toLowerCase().includes("gigi") ? "G" : "A";
      const counter = await tx.queueCounter.upsert({
        where: { queueDate_prefix: { queueDate: parsedDate, prefix } },
        create: { queueDate: parsedDate, prefix, lastNumber: 1 },
        update: { lastNumber: { increment: 1 } },
      });
      const queueNumber = prefix + "-" + String(counter.lastNumber).padStart(3, "0");
      await tx.queue.create({ data: { registrationId: registration.id, queueDate: parsedDate, prefix, queueNumber } });
      await tx.payment.create({ data: { registrationId: registration.id, invoiceCode: code("INV") } });
      return { patientCode, registrationCode, queueNumber, registrationDate: date, status: "MENUNGGU" };
    }), true);
    return c.json({ success: true, message: "Pendaftaran berhasil.", data }, 201);
  } catch (error) {
    console.error(error);
    return jsonError(c, 500, "Pendaftaran belum dapat diproses. Silakan coba kembali atau hubungi petugas.");
  }
});

registrationsRoutes.get("/registrations", auth, allowRoles("ADMIN", "DOCTOR", "CLINIC_HEAD"), async (c) => {
  const prisma = c.get("prisma");
  const user = c.get("user");
  if (user.role === "DOCTOR" && !user.doctorId) return jsonError(c, 403, "Akun dokter belum terhubung dengan profil dokter.");
  const rows = await prisma.registration.findMany({
    where: { id: { notIn: await archivedIds(prisma, "registrations") }, ...(user.role === "DOCTOR" ? { doctorId: user.doctorId! } : {}) },
    include: { patientRelation: true, doctorRelation: true, queues: true },
    orderBy: [{ registrationDate: "desc" }, { id: "desc" }], take: 500,
  });
  const data = rows.map(({ id, registrationCode, registrationDate, complaint, payerType, insurerName, status, patientRelation: p, doctorRelation: d, queues: q }) => ({
    id, registrationCode, registrationDate: registrationDate.toISOString().slice(0, 10), complaint, payerType, insurerName, status,
    patientCode: p.patientCode, patientName: p.fullName, gender: p.gender, age: p.age, phone: p.phone, address: p.address,
    doctorName: d.fullName, specialty: d.specialty, queueId: q?.id ?? null, queueNumber: q?.queueNumber ?? null, queueStatus: q?.status ?? null,
  }));
  return c.json({ success: true, data });
});

registrationsRoutes.patch("/registrations/:id/status", auth, allowRoles("ADMIN"), async (c) => {
  const prisma = c.get("prisma");
  const id = Number(c.req.param("id"));
  const body = await c.req.json().catch(() => null) as any;
  const allowed = ["MENUNGGU", "DIKONFIRMASI", "SELESAI", "DIBATALKAN"];
  if (!allowed.includes(body?.status)) return jsonError(c, 400, "Status pendaftaran tidak valid.");
  const userId = c.get("user").id;
  const found = await prisma.$transaction(async (tx) => {
    const { count } = await tx.registration.updateMany({ where: { id }, data: { status: body.status } });
    if (!count) return false;
    await audit(tx, userId, "UPDATE_STATUS", "registrations", id, `Status menjadi ${body.status}`);
    return true;
  });
  if (!found) return jsonError(c, 404, "Pendaftaran tidak ditemukan.");
  return c.json({ success: true, message: "Status pendaftaran diperbarui." });
});
