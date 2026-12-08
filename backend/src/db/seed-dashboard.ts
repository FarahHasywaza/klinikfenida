import "dotenv/config";
import { todayJakarta } from "../utils/date";

const databaseHost = new URL(process.env.DATABASE_URL ?? "postgresql://invalid").hostname;
if (process.env.NODE_ENV === "production" || (!["localhost", "127.0.0.1", "[::1]"].includes(databaseHost) && !process.argv.includes("--allow-remote"))) {
  throw new Error("Seeder demo hanya untuk database pengembangan. Database nonlokal memerlukan --allow-remote.");
}

const { db } = await import("./client");
try {
  const doctors = await db.user.findMany({
    where: { role: "DOCTOR", isActive: true, doctorId: { not: null }, username: { in: ["dokter", "dokter.nurul", "dokter.sitti"] } },
    select: { doctorId: true }, orderBy: { username: "asc" },
  });
  const doctorIds = [...new Set(doctors.flatMap(({ doctorId }) => doctorId === null ? [] : [doctorId]))];
  if (!doctorIds.length) throw new Error("Jalankan seed akun demo terlebih dahulu.");

  const today = new Date(`${todayJakarta()}T00:00:00Z`);
  let inserted = 0;
  for (const [index, visits] of [4, 7, 5, 8, 4, 6, 7].entries()) {
    const date = new Date(+today - (6 - index) * 86_400_000);
    const day = date.toISOString().slice(0, 10);
    for (let slot = 0; slot < visits; slot++) {
      const suffix = `${day}-${String(slot + 1).padStart(2, "0")}`;
      const registrationCode = `DEMO-REG-${suffix}`;
      const completed = (slot + index) % 4 !== 2;
      const cancelled = !completed && index < 6 && (slot + index) % 3 === 0;
      const when = new Date(`${day}T00:00:00+07:00`);
      const created = await db.$transaction(async (tx) => {
        if (await tx.registration.findUnique({ where: { registrationCode }, select: { id: true } })) return false;
        const registration = await tx.registration.create({ data: {
          registrationCode, registrationDate: date, createdAt: when, payerType: "UMUM",
          complaint: "Contoh kunjungan untuk pratinjau dashboard",
          status: completed ? "DIKONFIRMASI" : cancelled ? "DIBATALKAN" : "MENUNGGU",
          doctorRelation: { connect: { id: doctorIds[slot % doctorIds.length] } },
          patientRelation: { create: {
            patientCode: `DEMO-PSN-${suffix}`, fullName: `Pasien Demo ${suffix}`, gender: slot % 2 ? "PEREMPUAN" : "LAKI_LAKI",
            age: 24 + slot * 3, phone: "0000000000", address: "Alamat fiktif", createdAt: when,
          } },
          queues: cancelled ? undefined : { create: {
            queueDate: date, prefix: "DEMO", queueNumber: `DEMO-${String(slot + 1).padStart(2, "0")}`,
            status: completed ? "SELESAI" : slot % 2 ? "DIPANGGIL" : "MENUNGGU", createdAt: when,
          } },
          payments: { create: {
            invoiceCode: `DEMO-INV-${suffix}`, amount: completed ? 65000 + slot * 10000 : 0,
            status: completed ? "LUNAS" : "BELUM_BAYAR", paidAt: completed ? when : null, createdAt: when,
          } },
        }, select: { id: true, patientId: true, doctorId: true } });
        if (completed) {
          await tx.examination.create({ data: {
            registrationId: registration.id, patientId: registration.patientId, doctorId: registration.doctorId,
            examinationDate: when, result: "Hasil simulasi", diagnosis: "Contoh diagnosis", action: "Tindakan simulasi",
            medicalRecords: { create: { patientId: registration.patientId, summary: "Rekam medis fiktif", createdAt: when, updatedAt: when } },
            prescriptions: { create: { notes: "Resep fiktif untuk pratinjau", createdAt: when } },
            referrals: (slot + index) % 3 === 0 ? { create: {
              destination: "Fasilitas Demo", reason: "Contoh rujukan", status: "DITERBITKAN", createdAt: when,
            } } : undefined,
          } });
        }
        return true;
      });
      inserted += Number(created);
    }
  }
  console.log(`${inserted} pendaftaran DEMO baru sampai ${today.toISOString().slice(0, 10)} (WIB).`);
} finally {
  await db.$disconnect();
}
