import { Hono } from "hono";
import { allowRoles, auth } from "../../middlewares/auth";
import type { AppEnv } from "../../types/context";
import { todayJakarta } from "../../utils/date";

import { archivedIds } from "../../db/queries";

export const dashboardRoutes = new Hono<AppEnv>();

dashboardRoutes.get("/dashboard/summary", auth, allowRoles("ADMIN", "DOCTOR", "CLINIC_HEAD"), async (c) => {
  const prisma = c.get("prisma");
  const user = c.get("user");
  const today = todayJakarta();
  const date = new Date(today);
  const start = new Date(`${today}T00:00:00+07:00`);
  const day = { gte: start, lt: new Date(+start + 86_400_000) };
  const doctor = user.role === "DOCTOR" ? { doctorId: user.doctorId ?? { in: [] as number[] } } : {};
  const [patients, registrations, queues, payments] = await Promise.all(
    (["patients", "registrations", "queues", "payments"] as const).map((entity) => archivedIds(prisma, entity)),
  );
  const [patientCount, registrationsToday, activeQueues, examinationsToday, paid] = await Promise.all([
    prisma.patient.count({ where: { id: { notIn: patients } } }),
    prisma.registration.count({ where: { id: { notIn: registrations }, registrationDate: date, ...doctor } }),
    prisma.queue.count({ where: { id: { notIn: queues }, queueDate: date, status: { in: ["MENUNGGU", "DIPANGGIL", "DIPERIKSA"] },
      registrationRelation: { ...doctor, status: { notIn: ["DIBATALKAN", "SELESAI"] } } } }),
    prisma.examination.count({ where: { examinationDate: day, ...doctor } }),
    prisma.payment.aggregate({ where: { id: { notIn: payments }, status: "LUNAS", paidAt: day }, _sum: { amount: true } }),
  ]);
  return c.json({ success: true, data: { patients: patientCount, registrationsToday, activeQueues, examinationsToday, paidToday: Number(paid._sum.amount ?? 0) } });
});
