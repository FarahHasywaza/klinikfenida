import assert from "node:assert/strict";

// Run with: bun tests/routing.smoke.ts (from backend/). No database connection is used.
process.env.DATABASE_URL = "postgresql://127.0.0.1/fenida_smoke";
process.env.CORS_ORIGIN = "http://localhost:3000";
const { app, default: server } = await import("../src/index");

const expected = [
  ["GET","/api/v1/health",1],
  ["POST","/api/v1/auth/login",1],
  ["GET","/api/v1/auth/me",2],
  ["GET","/api/v1/public/doctors",1],
  ["POST","/api/v1/public/registrations",1],
  ["GET","/api/v1/dashboard/summary",3],
  ["GET","/api/v1/patients",3],
  ["PATCH","/api/v1/patients/:id/archive",3],
  ["PATCH","/api/v1/:entity/archive-all",3],
  ["PATCH","/api/v1/patients/:id",3],
  ["GET","/api/v1/registrations",3],
  ["PATCH","/api/v1/registrations/:id/status",3],
  ["GET","/api/v1/queues",3],
  ["PATCH","/api/v1/queues/:id",3],
  ["GET","/api/v1/doctors",3],
  ["GET","/api/v1/payments",3],
  ["PATCH","/api/v1/payments/:id",3],
  ["POST","/api/v1/examinations",3],
  ["GET","/api/v1/examinations",3],
  ["POST","/api/v1/prescriptions",3],
  ["GET","/api/v1/prescriptions",3],
  ["POST","/api/v1/referrals",3],
  ["GET","/api/v1/referrals",3],
  ["GET","/api/v1/medical-records",3],
  ["PATCH","/api/v1/medical-records/:id",3],
  ["GET","/api/v1/reports/:type",3],
  ["GET","/api/v1/audit-logs",3],
] as const;

const registered = new Map<string, number>();
for (const { method, path } of app.routes) {
  if (method === "ALL") continue;
  const key = `${method} ${path}`;
  registered.set(key, (registered.get(key) ?? 0) + 1);
}
assert.deepEqual(registered, new Map(expected.map(([method, path, handlers]) => [`${method} ${path}`, handlers])));
assert.equal(server.fetch, app.fetch);

for (const [method, path, handlers] of expected) {
  if (handlers === 1) continue;
  const requestPath = path.replace(":entity", "patients").replace(":id", "1").replace(":type", "patients");
  assert.equal((await app.request(requestPath, { method })).status, 401, `${method} ${path}`);
}

const origin = "http://localhost:3000";
const health = await app.request("/api/v1/health", { headers: { Origin: origin } });
assert.equal(health.status, 200);
assert.equal(health.headers.get("Access-Control-Allow-Origin"), origin);
const other = await app.request("/api/v1/health", { headers: { Origin: "https://other.example" } });
assert.equal(other.headers.get("Access-Control-Allow-Origin"), null);
assert.equal((await app.request("/api/v1/missing")).status, 404);
