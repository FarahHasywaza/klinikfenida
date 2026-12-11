import "dotenv/config";

const database = URL.parse(process.env.DATABASE_URL ?? "");
if (process.env.NODE_ENV !== "development" || !database ||
  !["postgres:", "postgresql:"].includes(database.protocol) ||
  !["localhost", "127.0.0.1", "[::1]"].includes(database.hostname) || database.search) {
  throw new Error("Seed demo hanya boleh dijalankan pada database PostgreSQL lokal dalam mode development (tanpa parameter URL).");
}

const { db } = await import("./client");

async function findDoctor(fullName: string) {
  const existing = await db.doctor.findFirst({ where: { fullName } });
  return existing ?? db.doctor.create({ data: { fullName, specialty: fullName.includes("Sitti") ? "Dokter Gigi" : "Dokter Umum" } });
}

async function ensureUser(fullName: string, username: string, password: string, role: string, doctorId: number | null = null) {
  if (await db.user.findUnique({ where: { username } })) return;
  await db.user.create({ data: { fullName, username, passwordHash: await Bun.password.hash(password), role, doctorId } });
}

try {
  const santhy = await findDoctor("dr. Santhy Annisa");
  const nurul = await findDoctor("dr. Nurul Hayatun Nupus");
  const sitti = await findDoctor("drg. Sitti Maisara Amanda");
  for (const doctor of [santhy, nurul, sitti]) {
    const start = doctor.id === santhy.id ? "08:00:00" : "16:00:00";
    const end = doctor.id === santhy.id ? "12:00:00" : "20:00:00";
    const startTime = new Date(`1970-01-01T${start}Z`);
    const endTime = new Date(`1970-01-01T${end}Z`);
    for (let weekday = 1; weekday <= 6; weekday++) {
      if (!await db.doctorSchedule.findFirst({ where: { doctorId: doctor.id, weekday, startTime } })) {
        await db.doctorSchedule.create({ data: { doctorId: doctor.id, weekday, startTime, endTime } });
      }
    }
  }
  await ensureUser("Administrator Klinik", "admin", "Admin123!", "ADMIN");
  await ensureUser(santhy.fullName, "dokter", "Dokter123!", "DOCTOR", santhy.id);
  await ensureUser(nurul.fullName, "dokter.nurul", "Dokter123!", "DOCTOR", nurul.id);
  await ensureUser(sitti.fullName, "dokter.sitti", "Dokter123!", "DOCTOR", sitti.id);
  await ensureUser("Petugas Rekam Medis", "rekammedis", "Medis123!", "MEDICAL_RECORDS");
  await ensureUser("Kepala Klinik", "kepala", "Kepala123!", "CLINIC_HEAD");
  console.log("Seed berhasil. Ganti seluruh kata sandi demo sebelum digunakan di lingkungan nyata.");
} catch (error) {
  console.error("Gagal membuat seed:", error);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
