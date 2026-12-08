import type { PrismaClient } from "../generated/prisma/client";

export type Role = "ADMIN" | "DOCTOR" | "MEDICAL_RECORDS" | "CLINIC_HEAD";
type UserClaims = { id: number; name: string; username: string; role: Role; doctorId: number | null };
export type AppEnv = { Variables: { user: UserClaims; prisma: PrismaClient } };
