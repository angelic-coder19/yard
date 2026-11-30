// Pull events from the UAPB campus calendar into Yard. Safe to run repeatedly.
// Run: npm run sync:uapb
import { syncUapbCalendar } from "@/lib/sources/uapb-calendar";
import { pool } from "@/lib/db";

const counts = await syncUapbCalendar("2026-10-01", "2027-01-31");
console.log("UAPB calendar sync:", counts);
await pool.end();
