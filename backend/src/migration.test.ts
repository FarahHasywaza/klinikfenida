import assert from "node:assert/strict";
import { test } from "bun:test";

const testUrl = process.env.TEST_DATABASE_URL;
const integration = testUrl ? test : test.skip;

test("JWT configuration rejects a missing, weak, or sample secret", () => {
  for (const [value, expected] of [["", 1], ["short", 1], ["development-only-change-this-secret-32-chars", 1], ["replace-with-a-random-secret-at-least-32-characters-long", 1], [crypto.randomUUID(), 0]] as const) {
    const result = Bun.spawnSync([process.execPath, "--no-env-file", "-e", 'await import("./config/auth.ts")'], {
      cwd: import.meta.dir, env: { ...process.env, JWT_SECRET: value },
    });
    assert.equal(result.exitCode, expected);
    if (expected) assert.match(result.stderr.toString(), /JWT_SECRET/);
  }
});

test("demo seed refuses production and non-local databases before importing the client", () => {
  for (const [NODE_ENV, DATABASE_URL] of [["production", "postgresql://localhost/clinic"], ["development", "postgresql://remote.invalid/clinic"], ["development", "postgresql://localhost/clinic?host=remote.invalid"]]) {
    const result = Bun.spawnSync([process.execPath, "--no-env-file", "db/seed.ts"], {
      cwd: import.meta.dir, env: { ...process.env, NODE_ENV, DATABASE_URL },
    });
    assert.equal(result.exitCode, 1);
    assert.match(result.stderr.toString(), /Seed demo hanya boleh/);
  }
});

integration("Prisma/PostgreSQL preserves API, transactions, dates and access control", async () => {
  assert(testUrl && new URL(testUrl).pathname.endsWith("_test"), "Use a disposable database ending in _test");
  process.env.DATABASE_URL = testUrl;
  process.env.JWT_SECRET = crypto.randomUUID();
  const { db } = await import("./db/client");
  const { app } = await import("./index");
  const suffix = crypto.randomUUID().slice(0, 8);
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  const doctor = await db.doctor.create({ data: { fullName: `Test ${suffix}`, specialty: "Dokter Umum" } });
  await db.doctorSchedule.create({ data: { doctorId: doctor.id, weekday: 1,
    startTime: new Date("1970-01-01T08:00:00Z"), endTime: new Date("1970-01-01T12:00:00Z") } });
  const passwordHash = await Bun.password.hash("Test-password-123!");
  for (const [role, username, doctorId] of [
    ["ADMIN", `admin-${suffix}`, null], ["DOCTOR", `doctor-${suffix}`, doctor.id],
    ["DOCTOR", `other-${suffix}`, null], ["MEDICAL_RECORDS", `records-${suffix}`, null],
  ] as const) await db.user.create({ data: { role, username, doctorId, fullName: username, passwordHash } });

  async function request(path: string, token?: string, method = "GET", body?: unknown, expected = 200) {
    const response = await app.request(`/api/v1/${path}`, { method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body) });
    const json = await response.json() as any;
    assert.equal(response.status, expected, `${method} ${path}: ${JSON.stringify(json)}`);
    return json;
  }
  async function login(username: string) {
    return (await request("auth/login", undefined, "POST", { username: `${username}-${suffix}`, password: "Test-password-123!" })).data.token as string;
  }
  try {
    const admin = await login("admin"), medic = await login("doctor"), other = await login("other"), records = await login("records");
    await request("health");
    await request("auth/me", admin);
    const passwordChange = { currentPassword: "Test-password-123!", newPassword: "Changed-test-password-456!" };
    await request("auth/password", undefined, "PATCH", passwordChange, 401);
    await request("auth/password", other, "PATCH", { ...passwordChange, newPassword: "short" }, 400);
    await request("auth/password", other, "PATCH", { ...passwordChange, currentPassword: "incorrect" }, 400);
    await request("auth/password", other, "PATCH", passwordChange);
    await request("auth/login", undefined, "POST", { username: `other-${suffix}`, password: passwordChange.currentPassword }, 401);
    await request("auth/login", undefined, "POST", { username: `other-${suffix}`, password: passwordChange.newPassword });
    await login("admin");
    await request("patients", undefined, "GET", undefined, 401);
    await request("payments", medic, "GET", undefined, 403);
    const directory = (await request("public/doctors")).data;
    assert(directory.find((d: any) => d.id === doctor.id).schedules.some((s: any) => s.start_time === "08:00"));
    const registrationBody = { registrationDate: date, name: `Patient ${suffix}`, gender: "PEREMPUAN", age: 30,
      address: "Test address", phone: "0800000000", complaint: "Test complaint", doctorId: doctor.id, payerType: "UMUM" };
    await request("public/registrations", undefined, "POST", { ...registrationBody, registrationDate: "2099-02-30" }, 400);
    for (const invalid of [{ name: "  " }, { age: true }, { phone: "0".repeat(31) }, { payerType: "ASURANSI_LAIN", insurerName: "  " }]) {
      await request("public/registrations", undefined, "POST", { ...registrationBody, ...invalid }, 400);
    }
    const registrations = await Promise.all(Array.from({ length: 4 }, () => request("public/registrations", undefined, "POST", registrationBody, 201)));
    assert.equal(new Set(registrations.map((r) => r.data.queueNumber)).size, 4);
    const registered = registrations[0].data;
    assert.equal(registered.doctorName, doctor.fullName);
    const queues = (await request(`queues?date=${date}`, admin)).data;
    const queue = queues.find((q: any) => q.registrationCode === registered.registrationCode);
    assert(queue && queue.queueDate === date && queue.patientName === registrationBody.name);
    await request("queues", other, "GET", undefined, 403);
    assert((await request("registrations", other, "GET", undefined, 403)).message);
    const listing = (await request("registrations", admin)).data;
    assert.equal(listing.find((r: any) => r.id === queue.registrationId).registrationDate, date);
    await request(`registrations/${queue.registrationId}/status`, admin, "PATCH", { status: "DIKONFIRMASI" });
    await request(`queues/${queue.id}`, admin, "PATCH", { status: "DIPANGGIL" });
    const called = (await request(`queues?date=${date}`, admin)).data.find((q: any) => q.id === queue.id);
    assert(called.calledAt);
    const patients = (await request(`patients?q=${suffix.toUpperCase()}`, admin)).data;
    const patient = patients.find((p: any) => p.patientCode === registered.patientCode);
    assert(patient && patient.createdAt);
    await request(`patients/${patient.id}`, admin, "PATCH", { name: patient.name, address: patient.address, phone: patient.phone, age: patient.age, gender: patient.gender });
    const examBody = { registrationId: queue.registrationId, result: "Test result", diagnosis: "Test diagnosis", action: "Test action",
      prescription: { items: [{ drugName: "Test drug", dose: "1", frequency: "daily", duration: "3 days", quantity: "3" }] },
      referral: { destination: "Test hospital", reason: "Test reason" } };
    const exam = (await request("examinations", medic, "POST", examBody, 201)).data;
    await request("examinations", medic, "POST", examBody, 409);
    const medical = (await request("medical-records", records)).data.find((r: any) => r.examinationId === exam.id);
    assert(medical && medical.verificationStatus === "BELUM_DIVERIFIKASI");
    await request(`medical-records/${medical.id}`, records, "PATCH", { verified: true, summary: "Verified test" });
    assert.equal((await db.medicalRecord.findUniqueOrThrow({ where: { id: medical.id } })).verificationStatus, "TERVERIFIKASI");
    await request(`medical-records/${medical.id}`, records, "PATCH", { verified: "false" }, 400);
    await request(`medical-records/${medical.id}`, records, "PATCH", { summary: "Edited summary" });
    await request(`medical-records/${medical.id}`, records, "PATCH", { verified: false });
    const edited = await db.medicalRecord.findUniqueOrThrow({ where: { id: medical.id } });
    assert.equal(edited.summary, "Edited summary");
    assert.equal(edited.verificationStatus, "BELUM_DIVERIFIKASI");
    await request("medical-records/2147483647", records, "PATCH", { verified: true }, 404);
    assert.equal(await db.auditLog.count({ where: { entity: "medical_records", entityId: 2147483647 } }), 0);
    assert((await request("prescriptions", medic)).data.find((p: any) => p.examinationId === exam.id).items[0].drugName === "Test drug");
    assert((await request("referrals", medic)).data.some((r: any) => r.destination === "Test hospital"));
    const payments = (await request("payments", admin)).data;
    const payment = payments.find((p: any) => p.registrationCode === registered.registrationCode);
    assert.equal(typeof payment.amount, "number");
    assert.equal(payment.registrationDate, date);
    for (const amount of [null, "100", -1, 1.001, 10_000_000_000]) {
      await request(`payments/${payment.id}`, admin, "PATCH", { amount, method: "TUNAI", status: "LUNAS" }, 400);
    }
    await request(`payments/${payment.id}`, admin, "PATCH", { amount: 12345.67, method: "TUNAI", status: "LUNAS" });
    const summary = (await request("dashboard/summary", admin)).data;
    assert(summary.paidToday >= 12345.67);
    for (const query of [`from=${date}`, "from=&to=", "from=2099-02-30&to=2099-03-02", "from=2099-03-02&to=2099-03-01"]) {
      await request(`reports/medical-records?${query}`, admin, "GET", undefined, 400);
    }
    const cancelled = queues.find((q: any) => q.registrationCode === registrations[3].data.registrationCode);
    await request(`registrations/${cancelled.registrationId}/status`, admin, "PATCH", { status: "DIBATALKAN" });
    assert.equal((await db.queue.findUniqueOrThrow({ where: { id: cancelled.id } })).status, "DILEWATI");
    assert(!(await request(`queues?date=${date}`, admin)).data.some((q: any) => q.id === cancelled.id));
    assert(!(await request(`queues?date=${date}`, medic)).data.some((q: any) => q.id === cancelled.id));
    assert.equal((await request("dashboard/summary", admin)).data.activeQueues, summary.activeQueues - 1);
    await request(`queues/${cancelled.id}`, admin, "PATCH", { status: "DIPANGGIL" }, 409);
    await request(`registrations/${cancelled.registrationId}/status`, admin, "PATCH", { status: "DIKONFIRMASI" }, 409);
    await request(`registrations/${queue.registrationId}/status`, admin, "PATCH", { status: "DIBATALKAN" }, 409);
    await request("examinations", medic, "POST", { ...examBody, registrationId: cancelled.registrationId }, 409);
    for (const type of ["patients", "services", "payments", "medical-records"]) {
      const report = (await request(`reports/${type}?from=${date}&to=${date}`, admin)).data;
      assert(report.length > 0);
      assert(Object.hasOwn(report[0], type === "payments" ? "namaPasien" : "kodePasien"));
    }
    const second = queues.find((q: any) => q.registrationCode === registrations[1].data.registrationCode);
    const exam2 = (await request("examinations", medic, "POST", { ...examBody, registrationId: second.registrationId, prescription: undefined, referral: undefined }, 201)).data;
    await request("prescriptions", medic, "POST", { examinationId: exam2.id, items: examBody.prescription.items }, 201);
    await request("referrals", medic, "POST", { examinationId: exam2.id, destination: "Second hospital", reason: "Test" }, 201);
    // A failure after patient/registration creation must roll back both and the queue counter.
    const before = await db.patient.count();
    const counterBefore = await db.queueCounter.findUniqueOrThrow({ where: { queueDate_prefix: { queueDate: new Date(`${date}T00:00:00Z`), prefix: "A" } } });
    await db.queueCounter.update({ where: { queueDate_prefix: { queueDate: counterBefore.queueDate, prefix: "A" } }, data: { lastNumber: 2147483647 } });
    await request("public/registrations", undefined, "POST", registrationBody, 500);
    assert.equal(await db.patient.count(), before);
    assert.equal((await db.queueCounter.findUniqueOrThrow({ where: { queueDate_prefix: { queueDate: counterBefore.queueDate, prefix: "A" } } })).lastNumber, 2147483647);
    await db.queueCounter.update({ where: { queueDate_prefix: { queueDate: counterBefore.queueDate, prefix: "A" } }, data: { lastNumber: counterBefore.lastNumber } });
    const third = queues.find((q: any) => q.registrationCode === registrations[2].data.registrationCode);
    const examCount = await db.examination.count();
    await request("examinations", medic, "POST", { ...examBody, registrationId: third.registrationId,
      prescription: { items: [{ ...examBody.prescription.items[0], drugName: "x".repeat(181) }] } }, 500);
    assert.equal(await db.examination.count(), examCount);
    assert.equal((await db.registration.findUniqueOrThrow({ where: { id: third.registrationId } })).status, "MENUNGGU");
    const otherDoctor = await db.doctor.create({ data: { fullName: `Other ${suffix}`, specialty: "Dokter Gigi" } });
    await db.user.update({ where: { username: `other-${suffix}` }, data: { doctorId: otherDoctor.id } });
    const outsider = await login("other");
    assert.equal((await request("queues?range=all", outsider)).data.length, 0);
    await request("examinations", outsider, "POST", { ...examBody, registrationId: third.registrationId }, 404);
    assert.equal((await request(`patients?q=${encodeURIComponent("' OR 1=1 --")}`, admin)).data.length, 0);
    await request("constructor/archive-all", admin, "PATCH", { archived: true }, 404);
    await assert.rejects(db.user.create({ data: { fullName: "Invalid", username: `invalid-${suffix}`, passwordHash, role: "INVALID" } }));
    await assert.rejects(db.queue.create({ data: { registrationId: queue.registrationId, queueDate: new Date(`${date}T00:00:00Z`), prefix: "A", queueNumber: "A-duplicate" } }));
    await request(`patients/${patient.id}/archive`, admin, "PATCH", { archived: true });
    assert(!(await request(`patients?q=${registered.patientCode}`, admin)).data.some((p: any) => p.id === patient.id));
    assert(await db.patient.findUnique({ where: { id: patient.id } }));
    for (const entity of ["queues", "registrations", "payments", "patients"]) {
      const archived = await request(`${entity}/archive-all`, admin, "PATCH", { archived: true });
      assert(archived.data.archivedCount > 0);
      assert.equal((await request(`${entity}/archive-all`, admin, "PATCH", { archived: true })).data.archivedCount, 0);
    }
    await request("audit-logs", admin);
  } finally {
    await db.$disconnect();
  }
}, 30000);
