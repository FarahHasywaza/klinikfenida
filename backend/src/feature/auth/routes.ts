import { Hono } from "hono";
import { SignJWT } from "jose";
import { secret } from "../../config/auth";
import { auth } from "../../middlewares/auth";
import type { AppEnv, Role } from "../../types/context";
import { jsonError } from "../../utils/http";

export const authRoutes = new Hono<AppEnv>();

authRoutes.post("/auth/login", async (c) => {
  const prisma = c.get("prisma");
  const body = await c.req.json().catch(() => null) as { username?: string; password?: string; role?: Role } | null;
  if (!body?.username || !body.password) return jsonError(c, 400, "Username dan password wajib diisi.");
  const user = await prisma.user.findUnique({ where: { username: body.username.trim() } });
  if (!user || !user.isActive || !(await Bun.password.verify(body.password, user.passwordHash))) return jsonError(c, 401, "Username atau password salah.");
  if (body.role && body.role !== user.role) return jsonError(c, 403, "Akun ini tidak memiliki akses untuk peran yang dipilih.");
  const token = await new SignJWT({ name: user.fullName, username: user.username, role: user.role, doctorId: user.doctorId ? Number(user.doctorId) : null })
    .setProtectedHeader({ alg: "HS256" }).setSubject(String(user.id)).setIssuedAt().setExpirationTime("8h").sign(secret);
  return c.json({ success: true, data: { token, user: { id: Number(user.id), name: user.fullName, username: user.username, role: user.role, doctorId: user.doctorId ? Number(user.doctorId) : null } } });
});

authRoutes.get("/auth/me", auth, (c) => c.json({ success: true, data: c.get("user") }));
