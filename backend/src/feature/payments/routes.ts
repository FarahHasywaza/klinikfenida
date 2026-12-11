import { archivedIds, audit } from "../../db/queries";
import { Hono } from "hono";
import { allowRoles, auth } from "../../middlewares/auth";
import type { AppEnv } from "../../types/context";
import { jsonError } from "../../utils/http";

export const paymentsRoutes = new Hono<AppEnv>();

paymentsRoutes.get("/payments", auth, allowRoles("ADMIN", "CLINIC_HEAD"), async (c) => {
  const prisma = c.get("prisma");
  const rows = await prisma.payment.findMany({
    where: { id: { notIn: await archivedIds(prisma, "payments") } }, orderBy: { createdAt: "desc" }, take: 500,
    include: { registrationRelation: { include: { patientRelation: true, doctorRelation: true } } },
  });
  const data = rows.map(({ id, invoiceCode, amount, method, status, paidAt, registrationRelation: r }) => ({
    id, invoiceCode, amount: Number(amount), method, status, paidAt, registrationCode: r.registrationCode, payerType: r.payerType,
    patientName: r.patientRelation.fullName, patientCode: r.patientRelation.patientCode, doctorName: r.doctorRelation.fullName,
    registrationDate: r.registrationDate.toISOString().slice(0, 10),
  }));
  return c.json({ success: true, data });
});

paymentsRoutes.patch("/payments/:id", auth, allowRoles("ADMIN"), async (c) => {
  const prisma = c.get("prisma");
  const id = Number(c.req.param("id"));
  const body = await c.req.json().catch(() => null) as any;
  const methods = ["TUNAI", "TRANSFER", "KARTU", "BPJS", "LAINNYA"];
  const statuses = ["BELUM_BAYAR", "LUNAS", "DITANGGUNG_ASURANSI"];
  if (body?.amount === undefined || Number(body.amount) < 0 || !methods.includes(body.method) || !statuses.includes(body.status)) return jsonError(c, 400, "Data pembayaran tidak valid.");
  const userId = c.get("user").id;
  const found = await prisma.$transaction(async (tx) => {
    const { count } = await tx.payment.updateMany({ where: { id }, data: { amount: Number(body.amount), method: body.method, status: body.status, paidAt: body.status === "LUNAS" ? new Date() : null } });
    if (!count) return false;
    await audit(tx, userId, "UPDATE_PAYMENT", "payments", id, `Pembayaran ${body.status}`);
    return true;
  });
  if (!found) return jsonError(c, 404, "Pembayaran tidak ditemukan.");
  return c.json({ success: true, message: "Pembayaran diperbarui." });
});
