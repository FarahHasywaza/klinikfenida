
import { createPool } from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as schema from "./schema";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error(
    "DATABASE_URL belum diatur. Periksa backend/.env."
  );
}

let parsed: URL;

try {
  parsed = new URL(databaseUrl);
} catch {
  throw new Error(
    "DATABASE_URL tidak valid. Periksa format URL MySQL."
  );
}

const database = decodeURIComponent(
  parsed.pathname.replace(/^\/+/, "")
);

const port = Number(parsed.port || 3306);

const hostname = parsed.hostname.toLowerCase();

if (!hostname || !parsed.username || !database) {
  throw new Error(
    "DATABASE_URL harus memuat hostname, username, dan nama database."
  );
}

// Identifikasi koneksi lokal.
const isLocalDatabase = [
  "localhost",
  "127.0.0.1",
  "::1",
].includes(hostname);

// TiDB Cloud menggunakan TLS.
const useSsl =
  process.env.DATABASE_SSL === "true" ||
  port === 4000;

// Cari CA certificate jika tersedia.
function findCaCertificate(): string | undefined {
  const configuredPath = process.env.TIDB_CA_PATH?.trim();

  const candidates = configuredPath
    ? [resolve(configuredPath)]
    : [
        resolve(process.cwd(), "certs.pem"),
        resolve(process.cwd(), "../certs.pem"),
        resolve(process.cwd(), "../../certs.pem"),
      ];

  const caPath = candidates.find((candidate) =>
    existsSync(candidate)
  );

  if (configuredPath && !caPath) {
    throw new Error(
      `CA certificate tidak ditemukan: ${configuredPath}`
    );
  }

  return caPath;
}

const caPath = useSsl
  ? findCaCertificate()
  : undefined;

// Konfigurasi TLS untuk TiDB Cloud.
const ssl = useSsl
  ? {
      minVersion: "TLSv1.2" as const,
      rejectUnauthorized: true,
      ...(caPath
        ? { ca: readFileSync(caPath, "utf8") }
        : {}),
    }
  : undefined;

export const pool = createPool({
  host: hostname,
  port,

  user: decodeURIComponent(parsed.username),

  password: decodeURIComponent(parsed.password),

  database,

  waitForConnections: true,

  connectionLimit: Number(
    process.env.DB_CONNECTION_LIMIT || 5
  ),

  connectTimeout: 15000,

  enableKeepAlive: true,

  keepAliveInitialDelay: 0,

  timezone: "+07:00",

  decimalNumbers: true,

  multipleStatements: true,

  // Hanya mengizinkan public key retrieval
  // untuk MySQL lokal tanpa TLS.
  allowPublicKeyRetrieval:
    isLocalDatabase && !useSsl,

  // TiDB Cloud wajib menggunakan TLS.
  ...(ssl ? { ssl } : {}),
});

export const db = drizzle(pool, {
  schema,
  mode: "default",
});
