import { createPool } from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import * as schema from "./schema";

const databaseUrl = Bun.env.DATABASE_URL ?? process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL belum diatur. Salin backend/.env.example menjadi backend/.env lalu isi konfigurasi MySQL.");
}

const parsed = new URL(databaseUrl);
export const pool = createPool({
  host: parsed.hostname,
  port: Number(parsed.port || 3306),
  user: decodeURIComponent(parsed.username),
  password: decodeURIComponent(parsed.password),
  database: parsed.pathname.replace(/^\//, ""),
  waitForConnections: true,
  connectionLimit: 10,
  timezone: "+07:00",
  decimalNumbers: true,
  multipleStatements: true,
  allowPublicKeyRetrieval: true,
});

export const db = drizzle(pool, { schema, mode: "default" });
