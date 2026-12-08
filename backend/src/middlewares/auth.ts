import type { MiddlewareHandler } from "hono";
import { jwtVerify } from "jose";
import { secret } from "../config/auth";
import type { AppEnv, Role } from "../types/context";
import { jsonError } from "../utils/http";

export const auth: MiddlewareHandler<AppEnv> = async (c, next) => {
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

export const allowRoles = (...roles: Role[]): MiddlewareHandler<AppEnv> => async (c, next) => {
  const user = c.get("user");
  if (!roles.includes(user.role)) return jsonError(c, 403, "Akses tidak diizinkan untuk akun ini.");
  await next();
};
