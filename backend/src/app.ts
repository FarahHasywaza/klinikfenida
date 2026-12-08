import { Hono, type MiddlewareHandler } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { SignJWT, jwtVerify } from "jose";
import type { ResultSetHeader } from "mysql2";
import { pool } from "./db/client";

type Role = "ADMIN" | "DOCTOR" | "MEDICAL_RECORDS" | "CLINIC_HEAD";
type UserClaims = { id: number; name: string; username: string; role: Role; doctorId: number | null };
type AppEnv = { Variables: { user: UserClaims } };

const app = new Hono<AppEnv>();
const secret = new TextEncoder().encode(process.env.JWT_SECRET ?? "development-only-change-this-secret-32-chars");
const allowedOrigin = process.env.CORS_ORIGIN ?? "http://localhost:3000";

app.use("*", logger());
app.use("/api/*", cors({ origin: allowedOrigin, credentials: true, allowHeaders: ["Content-Type", "Authorization"], allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"] }));

async function selectRows<T = Record<string, unknown>>(sql: string, values: unknown[] = []): Promise<T[]> {
  const [rows] = await pool.execute(sql, values as any[]);
  return rows as unknown as T[];
}

async function execute(sql: string, values: unknown[] = []) {
  const [result] = await pool.execute<ResultSetHeader>(sql, values as any[]);
  return result;
}

async function audit(userId: number | null, action: string, entity: string, entityId: number | null, detail?: string) {
  await execute("INSERT INTO audit_logs (user_id, action, entity, entity_id, detail) VALUES (?, ?, ?, ?, ?)", [userId, action, entity, entityId, detail ?? null]);
}

function todayJakarta() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function code(prefix: string) {
  const stamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(2, 12);
  const random = crypto.randomUUID().slice(0, 6).toUpperCase();
  return `${prefix}-${stamp}-${random}`;
}

function jsonError(c: any, status: 400 | 401 | 403 | 404 | 409 | 500, message: string) {
  return c.json({ success: false, message }, status);
}

const auth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const header = c.req.header("Authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return jsonError(c, 401, "Silakan login terlebih dahulu.");
  try {
    const { payload } = await jwtVerify(token, secret);
    c.set("user", {
      id: Number(payload.sub),
      name: String(payload.name ?? "Pengguna"),
      username: String(payload.username ?? ""),
      role: payload.role as Role,
      doctorId: payload.doctorId ? Number(payload.doctorId) : null,
    });
    await next();
  } catch {
    return jsonError(c, 401, "Sesi login tidak valid atau sudah berakhir.");
  }
};

const allowRoles = (...roles: Role[]): MiddlewareHandler<AppEnv> => async (c, next) => {
  const user = c.get("user");
  if (!roles.includes(user.role)) return jsonError(c, 403, "Akses tidak diizinkan untuk akun ini.");
  await next();
};

app.get("/api/v1/health", (c) => c.json({ success: true, service: "klinik-fenida-api", message: "Backend Klinik Fenida aktif", timezone: "Asia/Jakarta" }));

// Authentication
app.post("/api/v1/auth/login", async (c) => {
  const body = await c.req.json().catch(() => null) as { username?: string; password?: string; role?: Role } | null;
  if (!body?.username || !body.password) return jsonError(c, 400, "Username dan password wajib diisi.");
  const users = await selectRows<any>("SELECT id, full_name, username, password_hash, role, doctor_id, is_active FROM users WHERE username = ? LIMIT 1", [body.username.trim()]);
  const user = users[0];
  if (!user || !user.is_active || !(await Bun.password.verify(body.password, user.password_hash))) return jsonError(c, 401, "Username atau password salah.");
  if (body.role && body.role !== user.role) return jsonError(c, 403, "Akun ini tidak memiliki akses untuk peran yang dipilih.");
  const token = await new SignJWT({ name: user.full_name, username: user.username, role: user.role, doctorId: user.doctor_id ? Number(user.doctor_id) : null })
    .setProtectedHeader({ alg: "HS256" }).setSubject(String(user.id)).setIssuedAt().setExpirationTime("8h").sign(secret);
  return c.json({ success: true, data: { token, user: { id: Number(user.id), name: user.full_name, username: user.username, role: user.role, doctorId: user.doctor_id ? Number(user.doctor_id) : null } } });
});

app.get("/api/v1/auth/me", auth, (c) => c.json({ success: true, data: c.get("user") }));

// Public doctor directory and registration
app.get("/api/v1/public/doctors", async (c) => {
  const doctors = await selectRows<any>("SELECT id, full_name AS name, specialty, phone FROM doctors WHERE is_active = 1 ORDER BY id");
  const schedules = await selectRows<any>("SELECT doctor_id, weekday, TIME_FORMAT(start_time, '%H:%i') AS start_time, TIME_FORMAT(end_time, '%H:%i') AS end_time FROM doctor_schedules WHERE is_active = 1 ORDER BY weekday, start_time");
  const data = doctors.map((doctor) => ({ ...doctor, schedules: schedules.filter((s) => Number(s.doctor_id) === Number(doctor.id)) }));
  return c.json({ success: true, data });
});

app.post("/api/v1/public/registrations", async (c) => {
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
  const doctorRows = await selectRows<any>("SELECT id, specialty, is_active FROM doctors WHERE id = ? LIMIT 1", [doctorId]);
  if (!doctorRows[0] || !doctorRows[0].is_active) return jsonError(c, 404, "Dokter tidak ditemukan atau tidak aktif.");
  // Pendaftaran boleh dilakukan kapan saja untuk hari ini atau tanggal mendatang.
  // Ketersediaan hari/jam praktik dikonfirmasi petugas klinik, bukan dibatasi saat mengisi formulir.

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const patientCode = code("PSN");
    const registrationCode = code("REG");
    const invoiceCode = code("INV");
    const [patientResult] = await connection.execute<ResultSetHeader>(
      "INSERT INTO patients (patient_code, full_name, gender, age, phone, address) VALUES (?, ?, ?, ?, ?, ?)",
      [patientCode, String(body.name).trim(), body.gender, Number(body.age), String(body.phone).trim(), String(body.address).trim()],
    );
    const patientId = patientResult.insertId;
    const [registrationResult] = await connection.execute<ResultSetHeader>(
      "INSERT INTO registrations (registration_code, patient_id, doctor_id, registration_date, complaint, payer_type, insurer_name) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [registrationCode, patientId, doctorId, date, String(body.complaint).trim(), body.payerType, body.payerType === "ASURANSI_LAIN" ? (body.insurerName || null) : null],
    );
    const registrationId = registrationResult.insertId;
    const prefix = String(doctorRows[0].specialty).toLowerCase().includes("gigi") ? "G" : "A";
    await connection.execute("INSERT INTO queue_counters (queue_date, prefix, last_number) VALUES (?, ?, 0) ON DUPLICATE KEY UPDATE last_number = last_number", [date, prefix]);
    const [counterRows] = await connection.execute<any[]>("SELECT last_number FROM queue_counters WHERE queue_date = ? AND prefix = ? FOR UPDATE", [date, prefix]);
    const nextNumber = Number(counterRows[0].last_number) + 1;
    await connection.execute("UPDATE queue_counters SET last_number = ? WHERE queue_date = ? AND prefix = ?", [nextNumber, date, prefix]);
    const queueNumber = `${prefix}-${String(nextNumber).padStart(3, "0")}`;
    await connection.execute("INSERT INTO queues (registration_id, queue_date, prefix, queue_number) VALUES (?, ?, ?, ?)", [registrationId, date, prefix, queueNumber]);
    await connection.execute("INSERT INTO payments (registration_id, invoice_code, amount, status) VALUES (?, ?, 0, 'BELUM_BAYAR')", [registrationId, invoiceCode]);
    await connection.commit();
    return c.json({ success: true, message: "Pendaftaran berhasil.", data: { patientCode, registrationCode, queueNumber, registrationDate: date, status: "MENUNGGU" } }, 201);
  } catch (error) {
    await connection.rollback();
    console.error(error);
    return jsonError(c, 500, "Pendaftaran belum dapat diproses. Silakan coba kembali atau hubungi petugas.");
  } finally {
    connection.release();
  }
});

// Authenticated dashboards
app.get("/api/v1/dashboard/summary", auth, allowRoles("ADMIN", "DOCTOR", "CLINIC_HEAD"), async (c) => {
  const user = c.get("user");
  const today = todayJakarta();
  const doctorFilter = user.role === "DOCTOR" ? " AND r.doctor_id = ?" : "";
  const params = user.role === "DOCTOR" ? [today, user.doctorId] : [today];
  const [patientCount] = await selectRows<any>(
    `SELECT COUNT(*) AS total FROM patients p
     WHERE NOT EXISTS (
       SELECT 1 FROM audit_logs a
       WHERE a.action = 'ARCHIVE' AND a.entity = 'patients' AND a.entity_id = p.id
     )`
  );
  const [registrationCount] = await selectRows<any>(
    `SELECT COUNT(*) AS total FROM registrations r
     WHERE r.registration_date = ?
       AND NOT EXISTS (
         SELECT 1 FROM audit_logs a
         WHERE a.action = 'ARCHIVE' AND a.entity = 'registrations' AND a.entity_id = r.id
       )${doctorFilter}`,
    params
  );
  const [queueCount] = await selectRows<any>(
    `SELECT COUNT(*) AS total FROM queues q
     JOIN registrations r ON r.id = q.registration_id
     WHERE q.queue_date = ?
       AND q.status IN ('MENUNGGU','DIPANGGIL','DIPERIKSA')
       AND NOT EXISTS (
         SELECT 1 FROM audit_logs a
         WHERE a.action = 'ARCHIVE' AND a.entity = 'queues' AND a.entity_id = q.id
       )${doctorFilter}`,
    params
  );
  const [examCount] = await selectRows<any>(`SELECT COUNT(*) AS total FROM examinations e WHERE DATE(e.examination_date) = ?${user.role === "DOCTOR" ? " AND e.doctor_id = ?" : ""}`, user.role === "DOCTOR" ? [today, user.doctorId] : [today]);
  const [paymentTotal] = await selectRows<any>(
    `SELECT COALESCE(SUM(p.amount),0) AS total FROM payments p
     WHERE p.status = 'LUNAS' AND DATE(p.paid_at) = ?
       AND NOT EXISTS (
         SELECT 1 FROM audit_logs a
         WHERE a.action = 'ARCHIVE' AND a.entity = 'payments' AND a.entity_id = p.id
       )`,
    [today]
  );
  return c.json({ success: true, data: { patients: Number(patientCount.total), registrationsToday: Number(registrationCount.total), activeQueues: Number(queueCount.total), examinationsToday: Number(examCount.total), paidToday: Number(paymentTotal.total) } });
});

app.get("/api/v1/patients", auth, allowRoles("ADMIN", "MEDICAL_RECORDS", "CLINIC_HEAD"), async (c) => {
  const q = c.req.query("q");
  const conditions = [
    `NOT EXISTS (
      SELECT 1 FROM audit_logs a
      WHERE a.action = 'ARCHIVE' AND a.entity = 'patients' AND a.entity_id = p.id
    )`,
  ];
  const values: unknown[] = [];
  if (q) {
    conditions.push("(p.full_name LIKE ? OR p.patient_code LIKE ? OR p.phone LIKE ?)");
    values.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  const data = await selectRows<any>(
    `SELECT p.id, p.patient_code AS patientCode, p.full_name AS name, p.gender, p.age, p.phone, p.address, p.created_at AS createdAt
     FROM patients p
     WHERE ${conditions.join(" AND ")}
     ORDER BY p.created_at DESC LIMIT 500`,
    values
  );
  return c.json({ success: true, data });
});

// Pengarsipan dilakukan melalui audit_logs agar data klinis tidak dihapus permanen.
// Hanya Admin yang dapat mengarsipkan satu pasien atau membersihkan satu tabel.
const archiveTargets = {
  patients: { table: "patients", label: "data pasien" },
  registrations: { table: "registrations", label: "data pendaftaran" },
  queues: { table: "queues", label: "data antrean" },
  payments: { table: "payments", label: "data pembayaran" },
} as const;

app.patch("/api/v1/patients/:id/archive", auth, allowRoles("ADMIN"), async (c) => {
  const id = Number(c.req.param("id"));
  const body = await c.req.json().catch(() => null) as any;
  if (!Number.isSafeInteger(id) || id <= 0) return jsonError(c, 400, "ID pasien tidak valid.");
  if (body?.archived !== true) return jsonError(c, 400, "Konfirmasi pengarsipan pasien tidak valid.");

  const patient = await selectRows<any>("SELECT id FROM patients WHERE id = ? LIMIT 1", [id]);
  if (!patient.length) return jsonError(c, 404, "Pasien tidak ditemukan.");

  const alreadyArchived = await selectRows<any>(
    "SELECT id FROM audit_logs WHERE action = 'ARCHIVE' AND entity = 'patients' AND entity_id = ? LIMIT 1",
    [id]
  );
  if (alreadyArchived.length) return jsonError(c, 409, "Pasien sudah diarsipkan sebelumnya.");

  await audit(c.get("user").id, "ARCHIVE", "patients", id, "Pasien diarsipkan oleh Admin. Riwayat medis tetap disimpan.");
  return c.json({ success: true, message: "Pasien berhasil diarsipkan. Riwayat medis tidak dihapus." });
});

app.patch("/api/v1/:entity/archive-all", auth, allowRoles("ADMIN"), async (c) => {
  const entity = c.req.param("entity") as keyof typeof archiveTargets;
  const target = archiveTargets[entity];
  if (!target) return jsonError(c, 404, "Tabel yang diminta tidak dapat diarsipkan.");

  const body = await c.req.json().catch(() => null) as any;
  if (body?.archived !== true) return jsonError(c, 400, "Konfirmasi Clear All tidak valid.");

  const user = c.get("user");
  const detail = `Clear All: ${target.label} diarsipkan oleh Admin. Data tidak dihapus permanen.`;
  const result = await execute(
    `INSERT INTO audit_logs (user_id, action, entity, entity_id, detail)
     SELECT ?, 'ARCHIVE', ?, src.id, ?
     FROM ${target.table} AS src
     WHERE NOT EXISTS (
       SELECT 1 FROM audit_logs a
       WHERE a.action = 'ARCHIVE' AND a.entity = ? AND a.entity_id = src.id
     )`,
    [user.id, entity, detail, entity]
  );
  return c.json({
    success: true,
    message: `${result.affectedRows} ${target.label} berhasil diarsipkan. Data tidak dihapus permanen.`,
    data: { archivedCount: result.affectedRows },
  });
});

app.patch("/api/v1/patients/:id", auth, allowRoles("ADMIN", "MEDICAL_RECORDS"), async (c) => {
  const id = Number(c.req.param("id"));
  const body = await c.req.json().catch(() => null) as any;
  if (!body?.name || !body?.address || !body?.phone) return jsonError(c, 400, "Nama, alamat, dan nomor telepon wajib diisi.");
  await execute("UPDATE patients SET full_name = ?, address = ?, phone = ?, age = ?, gender = ? WHERE id = ?", [body.name, body.address, body.phone, Number(body.age), body.gender, id]);
  await audit(c.get("user").id, "UPDATE", "patients", id, "Memperbarui biodata pasien");
  return c.json({ success: true, message: "Data pasien diperbarui." });
});

app.get("/api/v1/registrations", auth, allowRoles("ADMIN", "DOCTOR", "CLINIC_HEAD"), async (c) => {
  const user = c.get("user");
  const conditions = [
    `NOT EXISTS (
      SELECT 1 FROM audit_logs a
      WHERE a.action = 'ARCHIVE' AND a.entity = 'registrations' AND a.entity_id = r.id
    )`,
  ];
  const values: unknown[] = [];
  if (user.role === "DOCTOR") {
    if (!user.doctorId) return jsonError(c, 403, "Akun dokter belum terhubung dengan profil dokter.");
    conditions.push("r.doctor_id = ?");
    values.push(user.doctorId);
  }
  const data = await selectRows<any>(
    `SELECT r.id, r.registration_code AS registrationCode, r.registration_date AS registrationDate, r.complaint, r.payer_type AS payerType, r.insurer_name AS insurerName, r.status, p.patient_code AS patientCode, p.full_name AS patientName, p.gender, p.age, p.phone, p.address, d.full_name AS doctorName, d.specialty, q.id AS queueId, q.queue_number AS queueNumber, q.status AS queueStatus
     FROM registrations r
     JOIN patients p ON p.id = r.patient_id
     JOIN doctors d ON d.id = r.doctor_id
     LEFT JOIN queues q ON q.registration_id = r.id
     WHERE ${conditions.join(" AND ")}
     ORDER BY r.registration_date DESC, r.id DESC LIMIT 500`,
    values
  );
  return c.json({ success: true, data });
});

app.patch("/api/v1/registrations/:id/status", auth, allowRoles("ADMIN"), async (c) => {
  const id = Number(c.req.param("id"));
  const body = await c.req.json().catch(() => null) as any;
  const allowed = ["MENUNGGU", "DIKONFIRMASI", "SELESAI", "DIBATALKAN"];
  if (!allowed.includes(body?.status)) return jsonError(c, 400, "Status pendaftaran tidak valid.");
  await execute("UPDATE registrations SET status = ? WHERE id = ?", [body.status, id]);
  await audit(c.get("user").id, "UPDATE_STATUS", "registrations", id, `Status menjadi ${body.status}`);
  return c.json({ success: true, message: "Status pendaftaran diperbarui." });
});

app.get("/api/v1/queues", auth, allowRoles("ADMIN", "DOCTOR", "CLINIC_HEAD"), async (c) => {
  const user = c.get("user");
  const requestedDate = c.req.query("date");

  // Dokter secara default melihat antrean seluruh tanggal.
  // Admin dan Kepala Klinik secara default melihat antrean hari ini.
  const range = c.req.query("range") ?? (user.role === "DOCTOR" ? "all" : "today");

  const conditions: string[] = [
    `NOT EXISTS (
      SELECT 1 FROM audit_logs a
      WHERE a.action = 'ARCHIVE' AND a.entity = 'queues' AND a.entity_id = q.id
    )`,
  ];
  const values: unknown[] = [];

  if (requestedDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(requestedDate)) {
      return jsonError(c, 400, "Format tanggal harus YYYY-MM-DD.");
    }
    conditions.push("q.queue_date = ?");
    values.push(requestedDate);
  } else if (range === "today") {
    conditions.push("q.queue_date = ?");
    values.push(todayJakarta());
  } else if (range === "upcoming") {
    conditions.push("q.queue_date >= ?");
    values.push(todayJakarta());
  } else if (range !== "all") {
    return jsonError(c, 400, "Filter antrean tidak valid.");
  }

  // Dokter hanya boleh melihat pasien yang memilih dokter sesuai akun login.
  // Jika akun belum ditautkan ke profil dokter, jangan tampilkan antrean apa pun.
  if (user.role === "DOCTOR") {
    if (!user.doctorId) {
      return jsonError(c, 403, "Akun dokter belum terhubung dengan profil dokter. Hubungi administrator.");
    }
    conditions.push("r.doctor_id = ?");
    values.push(user.doctorId);
    conditions.push("r.status IN ('MENUNGGU', 'DIKONFIRMASI', 'SELESAI')");
  }

  const whereClause = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  const data = await selectRows<any>(
    `SELECT
      q.id,
      q.queue_number AS queueNumber,
      DATE_FORMAT(q.queue_date, '%Y-%m-%d') AS queueDate,
      q.status,
      q.called_at AS calledAt,
      r.id AS registrationId,
      r.registration_code AS registrationCode,
      r.doctor_id AS doctorId,
      r.status AS registrationStatus,
      r.complaint,
      r.payer_type AS payerType,
      p.patient_code AS patientCode,
      p.full_name AS patientName,
      p.gender,
      p.age,
      p.phone,
      d.full_name AS doctorName,
      d.specialty
    FROM queues q
    JOIN registrations r ON r.id = q.registration_id
    JOIN patients p ON p.id = r.patient_id
    JOIN doctors d ON d.id = r.doctor_id
    ${whereClause}
    ORDER BY q.queue_date ASC, q.prefix ASC, CAST(SUBSTRING_INDEX(q.queue_number, '-', -1) AS UNSIGNED) ASC, q.id ASC`,
    values
  );

  console.info("[queues-debug]", {
    role: user.role,
    range,
    requestedDate: requestedDate ?? null,
    doctorId: user.doctorId,
    resultCount: data.length,
  });

  return c.json({ success: true, data });
});

app.patch("/api/v1/queues/:id", auth, allowRoles("ADMIN"), async (c) => {
  const id = Number(c.req.param("id"));
  const body = await c.req.json().catch(() => null) as any;
  const allowed = ["MENUNGGU", "DIPANGGIL", "DIPERIKSA", "SELESAI", "DILEWATI"];
  if (!allowed.includes(body?.status)) return jsonError(c, 400, "Status antrean tidak valid.");
  await execute("UPDATE queues SET status = ?, called_at = CASE WHEN ? = 'DIPANGGIL' THEN CURRENT_TIMESTAMP ELSE called_at END WHERE id = ?", [body.status, body.status, id]);
  await audit(c.get("user").id, "UPDATE_STATUS", "queues", id, `Status antrean menjadi ${body.status}`);
  return c.json({ success: true, message: "Status antrean diperbarui." });
});

app.get("/api/v1/doctors", auth, allowRoles("ADMIN", "CLINIC_HEAD", "MEDICAL_RECORDS"), async (c) => {
  const doctors = await selectRows<any>("SELECT id, full_name AS name, specialty, phone, consultation_fee AS consultationFee, is_active AS isActive FROM doctors ORDER BY full_name");
  const schedules = await selectRows<any>("SELECT doctor_id AS doctorId, weekday, TIME_FORMAT(start_time, '%H:%i') AS startTime, TIME_FORMAT(end_time, '%H:%i') AS endTime FROM doctor_schedules WHERE is_active = 1 ORDER BY weekday, start_time");
  return c.json({ success: true, data: doctors.map((doctor) => ({ ...doctor, schedules: schedules.filter((s) => Number(s.doctorId) === Number(doctor.id)) })) });
});

app.get("/api/v1/payments", auth, allowRoles("ADMIN", "CLINIC_HEAD"), async (c) => {
  const data = await selectRows<any>(
    `SELECT pay.id, pay.invoice_code AS invoiceCode, pay.amount, pay.method, pay.status, pay.paid_at AS paidAt, r.registration_code AS registrationCode, r.payer_type AS payerType, p.full_name AS patientName, p.patient_code AS patientCode, d.full_name AS doctorName, r.registration_date AS registrationDate
     FROM payments pay
     JOIN registrations r ON r.id = pay.registration_id
     JOIN patients p ON p.id = r.patient_id
     JOIN doctors d ON d.id = r.doctor_id
     WHERE NOT EXISTS (
       SELECT 1 FROM audit_logs a
       WHERE a.action = 'ARCHIVE' AND a.entity = 'payments' AND a.entity_id = pay.id
     )
     ORDER BY pay.created_at DESC LIMIT 500`
  );
  return c.json({ success: true, data });
});

app.patch("/api/v1/payments/:id", auth, allowRoles("ADMIN"), async (c) => {
  const id = Number(c.req.param("id"));
  const body = await c.req.json().catch(() => null) as any;
  const methods = ["TUNAI", "TRANSFER", "KARTU", "BPJS", "LAINNYA"];
  const statuses = ["BELUM_BAYAR", "LUNAS", "DITANGGUNG_ASURANSI"];
  if (body?.amount === undefined || Number(body.amount) < 0 || !methods.includes(body.method) || !statuses.includes(body.status)) return jsonError(c, 400, "Data pembayaran tidak valid.");
  await execute("UPDATE payments SET amount = ?, method = ?, status = ?, paid_at = CASE WHEN ? = 'LUNAS' THEN CURRENT_TIMESTAMP ELSE NULL END WHERE id = ?", [Number(body.amount), body.method, body.status, body.status, id]);
  await audit(c.get("user").id, "UPDATE_PAYMENT", "payments", id, `Pembayaran ${body.status}`);
  return c.json({ success: true, message: "Pembayaran diperbarui." });
});

app.post("/api/v1/examinations", auth, allowRoles("DOCTOR"), async (c) => {
  const user = c.get("user");
  if (!user.doctorId) return jsonError(c, 403, "Akun dokter belum terhubung dengan profil dokter.");
  const body = await c.req.json().catch(() => null) as any;
  if (!body?.registrationId || !body?.result || !body?.diagnosis || !body?.action) return jsonError(c, 400, "Hasil pemeriksaan, diagnosis, dan tindakan wajib diisi.");
  const prescriptionItems = Array.isArray(body.prescription?.items) ? body.prescription.items : [];
  if (prescriptionItems.some((item: any) => !item.drugName || !item.dose || !item.frequency || !item.duration || !item.quantity)) return jsonError(c, 400, "Lengkapi nama obat, dosis, frekuensi, durasi, dan jumlah pada setiap item resep.");
  if (body.referral && (!body.referral.destination || !body.referral.reason)) return jsonError(c, 400, "Tujuan dan alasan rujukan wajib diisi.");
  const registrationRows = await selectRows<any>("SELECT id, patient_id, doctor_id, status FROM registrations WHERE id = ? LIMIT 1", [Number(body.registrationId)]);
  const registration = registrationRows[0];
  if (!registration || Number(registration.doctor_id) !== user.doctorId) return jsonError(c, 404, "Pendaftaran tidak ditemukan pada daftar dokter ini.");
  const existing = await selectRows<any>("SELECT id FROM examinations WHERE registration_id = ? LIMIT 1", [Number(body.registrationId)]);
  if (existing.length) return jsonError(c, 409, "Pemeriksaan untuk pendaftaran ini sudah dicatat.");

  const connection = await pool.getConnection();
  let examinationId = 0;
  try {
    await connection.beginTransaction();
    const [examResult] = await connection.execute<ResultSetHeader>("INSERT INTO examinations (registration_id, patient_id, doctor_id, result, diagnosis, action, therapy, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'SELESAI')", [registration.id, registration.patient_id, user.doctorId, body.result, body.diagnosis, body.action, body.therapy ?? null]);
    examinationId = examResult.insertId;
    await connection.execute("INSERT INTO medical_records (patient_id, examination_id, summary) VALUES (?, ?, ?)", [registration.patient_id, examinationId, `Diagnosis: ${body.diagnosis}. Tindakan: ${body.action}.`]);
    await connection.execute("UPDATE registrations SET status = 'SELESAI' WHERE id = ?", [registration.id]);
    await connection.execute("UPDATE queues SET status = 'SELESAI' WHERE registration_id = ?", [registration.id]);
    await connection.execute("UPDATE payments SET examination_id = ? WHERE registration_id = ?", [examinationId, registration.id]);

    if (prescriptionItems.length) {
      const [prescriptionResult] = await connection.execute<ResultSetHeader>("INSERT INTO prescriptions (examination_id, notes) VALUES (?, ?)", [examinationId, body.prescription?.notes ?? null]);
      for (const item of prescriptionItems) {
        await connection.execute("INSERT INTO prescription_items (prescription_id, drug_name, dose, frequency, duration, quantity, instructions) VALUES (?, ?, ?, ?, ?, ?, ?)", [prescriptionResult.insertId, item.drugName, item.dose, item.frequency, item.duration, item.quantity, item.instructions ?? null]);
      }
    }

    if (body.referral) {
      const [referralResult] = await connection.execute<ResultSetHeader>("INSERT INTO referrals (examination_id, destination, reason, notes, status) VALUES (?, ?, ?, ?, 'DITERBITKAN')", [examinationId, body.referral.destination, body.referral.reason, body.referral.notes ?? null]);
      await connection.execute("INSERT INTO audit_logs (user_id, action, entity, entity_id, detail) VALUES (?, 'CREATE_REFERRAL', 'referrals', ?, ?)", [user.id, referralResult.insertId, `Pemeriksaan ${examinationId}`]);
    }

    await connection.commit();
    try { await audit(user.id, "CREATE_EXAMINATION", "examinations", examinationId, `Pendaftaran ${registration.id}`); } catch (auditError) { console.error("Audit log gagal ditulis:", auditError); }
    return c.json({ success: true, message: "Pemeriksaan, rekam medis, dan data tindak lanjut berhasil disimpan.", data: { id: examinationId } }, 201);
  } catch (error) {
    await connection.rollback();
    console.error(error);
    return jsonError(c, 500, "Pemeriksaan belum dapat disimpan. Silakan periksa kembali dan coba lagi.");
  } finally {
    connection.release();
  }
});

app.get("/api/v1/examinations", auth, allowRoles("ADMIN", "DOCTOR", "MEDICAL_RECORDS", "CLINIC_HEAD"), async (c) => {
  const user = c.get("user");
  const doctorWhere = user.role === "DOCTOR" ? "WHERE e.doctor_id = ?" : "";
  const values = user.role === "DOCTOR" ? [user.doctorId] : [];
  const data = await selectRows<any>(`SELECT e.id, e.registration_id AS registrationId, e.examination_date AS examinationDate, e.result, e.diagnosis, e.action, e.therapy, p.patient_code AS patientCode, p.full_name AS patientName, p.age, p.gender, d.full_name AS doctorName FROM examinations e JOIN patients p ON p.id = e.patient_id JOIN doctors d ON d.id = e.doctor_id ${doctorWhere} ORDER BY e.examination_date DESC LIMIT 500`, values);
  return c.json({ success: true, data });
});

app.post("/api/v1/prescriptions", auth, allowRoles("DOCTOR"), async (c) => {
  const user = c.get("user");
  const body = await c.req.json().catch(() => null) as any;
  if (!body?.examinationId || !Array.isArray(body.items) || body.items.length === 0) return jsonError(c, 400, "Pilih pemeriksaan dan masukkan minimal satu obat.");
  const exams = await selectRows<any>("SELECT id FROM examinations WHERE id = ? AND doctor_id = ? LIMIT 1", [Number(body.examinationId), user.doctorId]);
  if (!exams.length) return jsonError(c, 404, "Pemeriksaan tidak ditemukan.");
  const [existing] = await selectRows<any>("SELECT id FROM prescriptions WHERE examination_id = ? LIMIT 1", [Number(body.examinationId)]);
  if (existing) return jsonError(c, 409, "Resep untuk pemeriksaan ini sudah dibuat.");
  const result = await execute("INSERT INTO prescriptions (examination_id, notes) VALUES (?, ?)", [Number(body.examinationId), body.notes ?? null]);
  for (const item of body.items) {
    if (!item.drugName || !item.dose || !item.frequency || !item.duration || !item.quantity) continue;
    await execute("INSERT INTO prescription_items (prescription_id, drug_name, dose, frequency, duration, quantity, instructions) VALUES (?, ?, ?, ?, ?, ?, ?)", [result.insertId, item.drugName, item.dose, item.frequency, item.duration, item.quantity, item.instructions ?? null]);
  }
  await audit(user.id, "CREATE_PRESCRIPTION", "prescriptions", result.insertId, `Pemeriksaan ${body.examinationId}`);
  return c.json({ success: true, message: "Resep berhasil disimpan.", data: { id: result.insertId } }, 201);
});

app.get("/api/v1/prescriptions", auth, allowRoles("ADMIN", "DOCTOR", "MEDICAL_RECORDS", "CLINIC_HEAD"), async (c) => {
  const user = c.get("user");
  const where = user.role === "DOCTOR" ? "WHERE e.doctor_id = ?" : "";
  const values = user.role === "DOCTOR" ? [user.doctorId] : [];
  const data = await selectRows<any>(`SELECT pr.id, pr.examination_id AS examinationId, pr.notes, pr.created_at AS createdAt, p.full_name AS patientName, p.patient_code AS patientCode, e.diagnosis, d.full_name AS doctorName FROM prescriptions pr JOIN examinations e ON e.id = pr.examination_id JOIN patients p ON p.id = e.patient_id JOIN doctors d ON d.id = e.doctor_id ${where} ORDER BY pr.created_at DESC`, values);
  for (const prescription of data) prescription.items = await selectRows<any>("SELECT drug_name AS drugName, dose, frequency, duration, quantity, instructions FROM prescription_items WHERE prescription_id = ?", [prescription.id]);
  return c.json({ success: true, data });
});

app.post("/api/v1/referrals", auth, allowRoles("DOCTOR"), async (c) => {
  const user = c.get("user");
  const body = await c.req.json().catch(() => null) as any;
  if (!body?.examinationId || !body?.destination || !body?.reason) return jsonError(c, 400, "Tujuan dan alasan rujukan wajib diisi.");
  const exams = await selectRows<any>("SELECT id FROM examinations WHERE id = ? AND doctor_id = ? LIMIT 1", [Number(body.examinationId), user.doctorId]);
  if (!exams.length) return jsonError(c, 404, "Pemeriksaan tidak ditemukan.");
  const result = await execute("INSERT INTO referrals (examination_id, destination, reason, notes, status) VALUES (?, ?, ?, ?, 'DITERBITKAN')", [Number(body.examinationId), body.destination, body.reason, body.notes ?? null]);
  await audit(user.id, "CREATE_REFERRAL", "referrals", result.insertId, `Pemeriksaan ${body.examinationId}`);
  return c.json({ success: true, message: "Surat rujukan berhasil dibuat.", data: { id: result.insertId } }, 201);
});

app.get("/api/v1/referrals", auth, allowRoles("ADMIN", "DOCTOR", "MEDICAL_RECORDS", "CLINIC_HEAD"), async (c) => {
  const user = c.get("user");
  const where = user.role === "DOCTOR" ? "WHERE e.doctor_id = ?" : "";
  const values = user.role === "DOCTOR" ? [user.doctorId] : [];
  const data = await selectRows<any>(`SELECT rf.id, rf.destination, rf.reason, rf.notes, rf.status, rf.created_at AS createdAt, p.full_name AS patientName, p.patient_code AS patientCode, d.full_name AS doctorName, e.diagnosis FROM referrals rf JOIN examinations e ON e.id = rf.examination_id JOIN patients p ON p.id = e.patient_id JOIN doctors d ON d.id = e.doctor_id ${where} ORDER BY rf.created_at DESC`, values);
  return c.json({ success: true, data });
});

app.get("/api/v1/medical-records", auth, allowRoles("ADMIN", "DOCTOR", "MEDICAL_RECORDS", "CLINIC_HEAD"), async (c) => {
  const user = c.get("user");
  const where = user.role === "DOCTOR" ? "WHERE e.doctor_id = ?" : "";
  const values = user.role === "DOCTOR" ? [user.doctorId] : [];
  const data = await selectRows<any>(`SELECT mr.id, mr.summary, mr.verification_status AS verificationStatus, mr.created_at AS createdAt, p.id AS patientId, p.patient_code AS patientCode, p.full_name AS patientName, p.age, e.id AS examinationId, e.diagnosis, e.result, e.action, e.therapy, e.examination_date AS examinationDate, d.full_name AS doctorName FROM medical_records mr JOIN patients p ON p.id = mr.patient_id JOIN examinations e ON e.id = mr.examination_id JOIN doctors d ON d.id = e.doctor_id ${where} ORDER BY mr.created_at DESC LIMIT 500`, values);
  return c.json({ success: true, data });
});

app.patch("/api/v1/medical-records/:id", auth, allowRoles("MEDICAL_RECORDS"), async (c) => {
  const user = c.get("user");
  const id = Number(c.req.param("id"));
  const body = await c.req.json().catch(() => null) as any;
  const status = body?.verified ? "TERVERIFIKASI" : "BELUM_DIVERIFIKASI";
  await execute("UPDATE medical_records SET summary = ?, verification_status = ?, updated_by = ? WHERE id = ?", [body?.summary ?? null, status, user.id, id]);
  await audit(user.id, "VERIFY_MEDICAL_RECORD", "medical_records", id, status);
  return c.json({ success: true, message: "Rekam medis berhasil diperbarui." });
});

app.get("/api/v1/reports/:type", auth, allowRoles("ADMIN", "CLINIC_HEAD"), async (c) => {
  const type = c.req.param("type");
  const from = c.req.query("from");
  const to = c.req.query("to");
  const dateClause = from && to ? " AND DATE(r.registration_date) BETWEEN ? AND ?" : "";
  const dateValues = from && to ? [from, to] : [];
  let data: any[] = [];
  if (type === "patients") {
    data = await selectRows<any>(`SELECT p.patient_code AS kodePasien, p.full_name AS namaPasien, p.gender AS jenisKelamin, p.age AS umur, p.phone AS telepon, p.address AS alamat, r.registration_date AS tanggalDaftar, r.payer_type AS penjamin, d.full_name AS dokter FROM patients p LEFT JOIN registrations r ON r.patient_id = p.id LEFT JOIN doctors d ON d.id = r.doctor_id WHERE 1=1${dateClause} ORDER BY r.registration_date DESC`, dateValues);
  } else if (type === "services") {
    data = await selectRows<any>(`SELECT p.patient_code AS kodePasien, p.full_name AS namaPasien, e.examination_date AS tanggalPemeriksaan, d.full_name AS dokter, e.diagnosis AS diagnosis, e.action AS tindakan, e.therapy AS terapi FROM examinations e JOIN patients p ON p.id = e.patient_id JOIN doctors d ON d.id = e.doctor_id JOIN registrations r ON r.id = e.registration_id WHERE 1=1${dateClause} ORDER BY e.examination_date DESC`, dateValues);
  } else if (type === "payments") {
    data = await selectRows<any>(`SELECT pay.invoice_code AS invoice, p.full_name AS namaPasien, pay.amount AS jumlah, pay.method AS metode, pay.status AS status, pay.paid_at AS tanggalBayar, r.registration_date AS tanggalDaftar FROM payments pay JOIN registrations r ON r.id = pay.registration_id JOIN patients p ON p.id = r.patient_id WHERE 1=1${dateClause} ORDER BY pay.created_at DESC`, dateValues);
  } else if (type === "medical-records") {
    data = await selectRows<any>(`SELECT p.patient_code AS kodePasien, p.full_name AS namaPasien, e.examination_date AS tanggalPemeriksaan, d.full_name AS dokter, e.diagnosis AS diagnosis, e.result AS hasil, e.action AS tindakan, e.therapy AS terapi, mr.verification_status AS statusRekamMedis FROM medical_records mr JOIN patients p ON p.id = mr.patient_id JOIN examinations e ON e.id = mr.examination_id JOIN doctors d ON d.id = e.doctor_id JOIN registrations r ON r.id = e.registration_id WHERE 1=1${dateClause} ORDER BY e.examination_date DESC`, dateValues);
  } else {
    return jsonError(c, 404, "Jenis laporan tidak ditemukan.");
  }
  return c.json({ success: true, data });
});

app.get("/api/v1/audit-logs", auth, allowRoles("ADMIN", "CLINIC_HEAD"), async (c) => {
  const data = await selectRows<any>("SELECT a.id, a.action, a.entity, a.entity_id AS entityId, a.detail, a.created_at AS createdAt, u.full_name AS userName FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.created_at DESC LIMIT 200");
  return c.json({ success: true, data });
});

app.notFound((c) => c.json({ success: false, message: "Endpoint tidak ditemukan." }, 404));
app.onError((error, c) => {
  console.error(error);
  return c.json({ success: false, message: "Terjadi kesalahan pada server." }, 500);
});

export default app;
export { app };
