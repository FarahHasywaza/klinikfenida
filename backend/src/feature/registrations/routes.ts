import { archivedIds, audit, retryTransaction } from "../../db/queries";
import { Hono } from "hono";
import { allowRoles, auth } from "../../middlewares/auth";
import type { AppEnv } from "../../types/context";
import { todayJakarta } from "../../utils/date";
import { jsonError } from "../../utils/http";
import { z } from "zod";

export const registrationsRoutes = new Hono<AppEnv>();

function code(prefix: string) {
  const stamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(2, 12);
  const random = crypto.randomUUID().slice(0, 6).toUpperCase();
  return `${prefix}-${stamp}-${random}`;
}

const registrationInput = z.object({
  registrationDate: z.iso.date(),
  name: z.string().trim().min(1).max(150),
  gender: z.enum(["LAKI_LAKI", "PEREMPUAN"]),
  age: z.number().int().min(0).max(120),
  address: z.string().trim().min(1),
  phone: z.string().trim().min(1).max(30),
  complaint: z.string().trim().min(1),
  doctorId: z.number().int().min(1).max(2147483647),
  payerType: z.enum(["BPJS", "UMUM", "ASURANSI_LAIN"]),
  insurerName: z.string().trim().max(120).optional(),
});

registrationsRoutes.post("/public/registrations", async (c) => {
  const prisma = c.get("prisma");
  const input = registrationInput.safeParse(await c.req.json().catch(() => null));
  if (!input.success) return jsonError(c, 400, `Data pendaftaran tidak valid: ${input.error.issues[0].path.join(".") || "formulir"}.`);
  const body = input.data;
  const { registrationDate: date, doctorId } = body;
  const parsedDate = new Date(date);
  if (date < todayJakarta()) return jsonError(c, 400, "Tanggal pendaftaran tidak boleh mendahului tanggal hari ini.");
  if (body.payerType === "ASURANSI_LAIN" && !body.insurerName) return jsonError(c, 400, "Nama asuransi wajib diisi untuk kategori asuransi lain.");
  const doctor = await prisma.doctor.findUnique({ where: { id: doctorId }, select: { fullName: true, specialty: true, isActive: true } });
  if (!doctor?.isActive) return jsonError(c, 404, "Dokter tidak ditemukan atau tidak aktif.");
  // Pendaftaran boleh dilakukan kapan saja untuk hari ini atau tanggal mendatang.
  // Ketersediaan hari/jam praktik dikonfirmasi petugas klinik, bukan dibatasi saat mengisi formulir.

  try {
    const data = await retryTransaction(() => prisma.$transaction(async (tx) => {
      const patientCode = code("PSN");
      const registrationCode = code("REG");
      const patient = await tx.patient.create({ data: {
        patientCode, fullName: body.name, gender: body.gender, age: body.age,
        phone: body.phone, address: body.address,
      } });
      const registration = await tx.registration.create({ data: {
        registrationCode, patientId: patient.id, doctorId, registrationDate: parsedDate,
        complaint: body.complaint, payerType: body.payerType,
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
      return { patientCode, registrationCode, queueNumber, registrationDate: date, doctorName: doctor.fullName, status: "MENUNGGU" };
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
  if (!Number.isInteger(id) || id <= 0 || id > 2147483647) return jsonError(c, 400, "ID pendaftaran tidak valid.");
  const body = await c.req.json().catch(() => null);
  const input = z.enum(["MENUNGGU", "DIKONFIRMASI", "SELESAI", "DIBATALKAN"]).safeParse(body?.status);
  if (!input.success) return jsonError(c, 400, "Status pendaftaran tidak valid.");
  const status = input.data;
  const userId = c.get("user").id;
  const result = await retryTransaction(() => prisma.$transaction(async (tx) => {
    const { count } = await tx.registration.updateMany({
      where: { id, status: { in: ["MENUNGGU", "DIKONFIRMASI"] } }, data: { status },
    });
    if (!count) {
      const current = await tx.registration.findUnique({ where: { id }, select: { status: true } });
      return !current ? "missing" : current.status === status ? "ok" : "closed";
    }
    if (status === "DIBATALKAN" || status === "SELESAI") {
      await tx.queue.updateMany({ where: { registrationId: id }, data: { status: status === "DIBATALKAN" ? "DILEWATI" : "SELESAI" } });
    }
    await audit(tx, userId, "UPDATE_STATUS", "registrations", id, `Status menjadi ${status}`);
    return "ok";
  }, { isolationLevel: "Serializable" }));
  if (result === "missing") return jsonError(c, 404, "Pendaftaran tidak ditemukan.");
  if (result === "closed") return jsonError(c, 409, "Pendaftaran yang selesai atau dibatalkan tidak dapat diubah.");
  return c.json({ success: true, message: "Status pendaftaran diperbarui." });
});
