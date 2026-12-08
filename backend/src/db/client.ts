import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl || !["postgres:", "postgresql:"].includes(new URL(databaseUrl).protocol)) {
  throw new Error("DATABASE_URL harus berupa URL PostgreSQL. Lihat backend/.env.example.");
}

export const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl, max: 10, options: "-c timezone=Asia/Jakarta" }),
});
