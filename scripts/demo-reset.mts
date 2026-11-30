// Removes test events created through GroupMe/@yard so the live demo starts clean.
// Keeps calendar + seeded events. Run: npm run demo:reset
import { pool } from "@/lib/db";
const { rowCount } = await pool.query("DELETE FROM events WHERE source = 'groupme'");
console.log(`removed ${rowCount} GroupMe test events`);
await pool.end();
