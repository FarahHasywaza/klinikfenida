import { Hono } from "hono";
import { allowRoles, auth } from "../../middlewares/auth";
import type { AppEnv } from "../../types/context";

export const doctorsRoutes = new Hono<AppEnv>();

const schedules = { where: { isActive: true }, orderBy: [{ weekday: "asc" }, { startTime: "asc" }] } as const;
const time = (value: Date) => value.toISOString().slice(11, 16);

doctorsRoutes.get("/public/doctors", async (c) => {
  const prisma = c.get("prisma");
  const rows = await prisma.doctor.findMany({ where: { isActive: true }, orderBy: { id: "asc" }, include: { doctorSchedules: { ...schedules, orderBy: [...schedules.orderBy] } } });
  const data = rows.map(({ id, fullName, specialty, phone, doctorSchedules }) => ({ id, name: fullName, specialty, phone,
    schedules: doctorSchedules.map((s) => ({ doctor_id: s.doctorId, weekday: s.weekday, start_time: time(s.startTime), end_time: time(s.endTime) })),
  }));
  return c.json({ success: true, data });
});

doctorsRoutes.get("/doctors", auth, allowRoles("ADMIN", "CLINIC_HEAD", "MEDICAL_RECORDS"), async (c) => {
  const prisma = c.get("prisma");
  const rows = await prisma.doctor.findMany({ orderBy: { fullName: "asc" }, include: { doctorSchedules: { ...schedules, orderBy: [...schedules.orderBy] } } });
  const data = rows.map(({ id, fullName, specialty, phone, consultationFee, isActive, doctorSchedules }) => ({
    id, name: fullName, specialty, phone, consultationFee: Number(consultationFee), isActive,
    schedules: doctorSchedules.map((s) => ({ doctorId: s.doctorId, weekday: s.weekday, startTime: time(s.startTime), endTime: time(s.endTime) })),
  }));
  return c.json({ success: true, data });
});
