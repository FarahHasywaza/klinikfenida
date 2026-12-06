import { readFile } from "node:fs/promises";
import { pool } from "./client";

try {
  const sql = await readFile(new URL("../../sql/schema.sql", import.meta.url), "utf8");
  await pool.query(sql);
  console.log("Database Klinik Fenida berhasil disiapkan.");
} catch (error) {
  console.error("Gagal menyiapkan database:", error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
