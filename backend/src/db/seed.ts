import { pool } from "./client";

async function findDoctor(name: string) {
  const [rows] = await pool.execute<any[]>("SELECT id FROM doctors WHERE full_name = ? LIMIT 1", [name]);
  if (rows.length) return Number(rows[0].id);
  const [result] = await pool.execute<any>("INSERT INTO doctors (full_name, specialty, consultation_fee) VALUES (?, ?, 0)", [name, name.includes("Sitti") ? "Dokter Gigi" : "Dokter Umum"]);
  return Number(result.insertId);
}

async function ensureUser(fullName: string, username: string, password: string, role: string, doctorId: number | null = null) {
  const [existing] = await pool.execute<any[]>("SELECT id FROM users WHERE username = ? LIMIT 1", [username]);
  if (existing.length) return;
  const passwordHash = await Bun.password.hash(password);
  await pool.execute(
    "INSERT INTO users (full_name, username, password_hash, role, doctor_id) VALUES (?, ?, ?, ?, ?)",
    [fullName, username, passwordHash, role, doctorId],
  );
}

try {
  const santhyId = await findDoctor("dr. Santhy Annisa");
  const nurulId = await findDoctor("dr. Nurul Hayatun Nupus");
  const sittiId = await findDoctor("drg. Sitti Maisara Amanda");

  const scheduleRows: Array<[number, number, string, string]> = [];
  for (const doctorId of [santhyId, nurulId, sittiId]) {
    const start = doctorId === santhyId ? "08:00:00" : "16:00:00";
    const end = doctorId === santhyId ? "12:00:00" : "20:00:00";
    for (let weekday = 1; weekday <= 6; weekday++) scheduleRows.push([doctorId, weekday, start, end]);
  }
  for (const [doctorId, weekday, start, end] of scheduleRows) {
    const [rows] = await pool.execute<any[]>("SELECT id FROM doctor_schedules WHERE doctor_id = ? AND weekday = ? AND start_time = ? LIMIT 1", [doctorId, weekday, start]);
    if (!rows.length) await pool.execute("INSERT INTO doctor_schedules (doctor_id, weekday, start_time, end_time) VALUES (?, ?, ?, ?)", [doctorId, weekday, start, end]);
  }

  await ensureUser("Administrator Klinik", "admin", "Admin123!", "ADMIN");
  await ensureUser("dr. Santhy Annisa", "dokter", "Dokter123!", "DOCTOR", santhyId);
  await ensureUser("dr. Nurul Hayatun Nupus", "dokter.nurul", "Dokter123!", "DOCTOR", nurulId);
  await ensureUser("drg. Sitti Maisara Amanda", "dokter.sitti", "Dokter123!", "DOCTOR", sittiId);
  await ensureUser("Petugas Rekam Medis", "rekammedis", "Medis123!", "MEDICAL_RECORDS");
  await ensureUser("Kepala Klinik", "kepala", "Kepala123!", "CLINIC_HEAD");

  console.log("Seed berhasil.");
  console.log("Akun demo: admin / Admin123!, dokter / Dokter123!, dokter.nurul / Dokter123!, dokter.sitti / Dokter123!, rekammedis / Medis123!, kepala / Kepala123!");
  console.log("Ganti seluruh kata sandi demo sebelum digunakan di lingkungan nyata.");
} catch (error) {
  console.error("Gagal membuat seed:", error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
