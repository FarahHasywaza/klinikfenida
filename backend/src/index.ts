import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { db } from "./db/client";
import { authRoutes } from "./feature/auth/routes";
import { dashboardRoutes } from "./feature/dashboard/routes";
import { archiveRoutes } from "./feature/archive/routes";
import { patientsRoutes } from "./feature/patients/routes";
import { registrationsRoutes } from "./feature/registrations/routes";
import { queuesRoutes } from "./feature/queues/routes";
import { doctorsRoutes } from "./feature/doctors/routes";
import { paymentsRoutes } from "./feature/payments/routes";
import { examinationsRoutes } from "./feature/examinations/routes";
import { prescriptionsRoutes } from "./feature/prescriptions/routes";
import { referralsRoutes } from "./feature/referrals/routes";
import { medicalRecordsRoutes } from "./feature/medical-records/routes";
import { reportsRoutes } from "./feature/reports/routes";
import { auditLogsRoutes } from "./feature/audit-logs/routes";
import type { AppEnv } from "./types/context";

const app = new Hono<AppEnv>();
const api = new Hono<AppEnv>();
const allowedOrigin = Bun.env.CORS_ORIGIN ?? "http://localhost:3000";

const apiCors = cors({
  origin: (origin) => origin !== "*" && origin === allowedOrigin ? origin : null,
  credentials: true,
  allowHeaders: ["Content-Type", "Authorization"],
  allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
});

app.use("*", logger());
app.use("/api/*", apiCors);

api.use("*", async (c, next) => {
  c.set("prisma", db);
  await next();
});

api.get("/health", (c) => c.json({ success: true, service: "klinik-fenida-api", message: "Backend Klinik Fenida aktif", timezone: "Asia/Jakarta" }));

// Mount archive-all before routes with a generic /:id path.
api.route("/", authRoutes);
api.route("/", dashboardRoutes);
api.route("/", archiveRoutes);
api.route("/", patientsRoutes);
api.route("/", registrationsRoutes);
api.route("/", queuesRoutes);
api.route("/", doctorsRoutes);
api.route("/", paymentsRoutes);
api.route("/", examinationsRoutes);
api.route("/", prescriptionsRoutes);
api.route("/", referralsRoutes);
api.route("/", medicalRecordsRoutes);
api.route("/", reportsRoutes);
api.route("/", auditLogsRoutes);
app.route("/api/v1", api);

app.notFound((c) => c.json({ success: false, message: "Endpoint tidak ditemukan." }, 404));
app.onError((error, c) => {
  console.error(error);
  return c.json({ success: false, message: "Terjadi kesalahan pada server." }, 500);
});

const port = Number(Bun.env.PORT ?? 8080);

if (import.meta.main) console.log(`Klinik Fenida API running at http://localhost:${port}`);

export { app };
export default { port, fetch: app.fetch };
