import { archivedIds, audit } from "../../db/queries";
import { Hono } from "hono";
import { allowRoles, auth } from "../../middlewares/auth";
import type { AppEnv } from "../../types/context";
import { jsonError } from "../../utils/http";

export const patientsRoutes = new Hono<AppEnv>();

patientsRoutes.get("/patients", auth, allowRoles("ADMIN", "MEDICAL_RECORDS", "CLINIC_HEAD"), async (c) => {
  const prisma = c.get("prisma");
  const q = c.req.query("q");
  const rows = await prisma.patient.findMany({
    where: { id: { notIn: await archivedIds(prisma, "patients") }, ...(q ? { OR: [
      { fullName: { contains: q, mode: "insensitive" } },
      { patientCode: { contains: q, mode: "insensitive" } },
      { phone: { contains: q, mode: "insensitive" } },
    ] } : {}) },
    orderBy: { createdAt: "desc" }, take: 500,
  });
  const data = rows.map(({ fullName, ...row }) => ({ ...row, name: fullName }));
  return c.json({ success: true, data });
});

patientsRoutes.patch("/patients/:id", auth, allowRoles("ADMIN", "MEDICAL_RECORDS"), async (c) => {
  const prisma = c.get("prisma");
  const id = Number(c.req.param("id"));
  const body = await c.req.json().catch(() => null) as any;
  if (!body?.name || !body?.address || !body?.phone) return jsonError(c, 400, "Nama, alamat, dan nomor telepon wajib diisi.");
  if (typeof body.gender !== "string") return jsonError(c, 400, "Jenis kelamin tidak valid.");
  const userId = c.get("user").id;
  const found = await prisma.$transaction(async (tx) => {
    const { count } = await tx.patient.updateMany({ where: { id }, data: { fullName: body.name, address: body.address, phone: body.phone, age: Number(body.age), gender: body.gender } });
    if (!count) return false;
    await audit(tx, userId, "UPDATE", "patients", id, "Memperbarui biodata pasien");
    return true;
  });
  if (!found) return jsonError(c, 404, "Pasien tidak ditemukan.");
  return c.json({ success: true, message: "Data pasien diperbarui." });
});
