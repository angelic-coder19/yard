// Smoke test: proves lib/db.ts can reach Postgres.
// Run: npm run db:check
import { pool } from "../lib/db.ts";

const { rows } = await pool.query("SELECT current_user, version()");
console.log("Connected as:", rows[0].current_user);
console.log(rows[0].version);
await pool.end();
