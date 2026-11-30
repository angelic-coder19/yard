// Runs every db/migrations/*.sql file that hasn't run yet, in filename order.
// Each file runs inside a transaction: it fully applies or not at all.
// Run: npm run db:migrate
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { pool } from "@/lib/db";

const dir = path.join(process.cwd(), "db", "migrations");

await pool.query(`
  CREATE TABLE IF NOT EXISTS schema_migrations (
    filename text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
  )`);

const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
const { rows } = await pool.query<{ filename: string }>("SELECT filename FROM schema_migrations");
const done = new Set(rows.map((r) => r.filename));

for (const file of files) {
  if (done.has(file)) continue;
  const sql = await readFile(path.join(dir, file), "utf8");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(sql);
    await client.query("INSERT INTO schema_migrations (filename) VALUES ($1)", [file]);
    await client.query("COMMIT");
    console.log("applied", file);
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("FAILED", file, (err as Error).message);
    process.exitCode = 1;
    break;
  } finally {
    client.release();
  }
}

console.log("migrations up to date");
await pool.end();
