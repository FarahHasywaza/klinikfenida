import type { Context } from "hono";
import type { AppEnv } from "../types/context";

export function jsonError(c: Context<AppEnv>, status: 400 | 401 | 403 | 404 | 409 | 500, message: string) {
  return c.json({ success: false, message }, status);
}
