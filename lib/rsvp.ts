// RSVP by campus email, no accounts (demo). Emails are stored but never displayed, logged, or returned.
import { createHash, randomBytes } from "node:crypto";
import { pool } from "@/lib/db";
import { redis } from "@/lib/redis";

export type RsvpResult =
  | { status: "going"; count: number; token: string; already: boolean }
  | { status: "not_found" }
  | { status: "ended" };

const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
const validId = (id: string) => /^\d{1,18}$/.test(id);

async function countFor(q: { query: typeof pool.query }, eventId: string): Promise<number> {
  const r = await q.query<{ n: number }>("SELECT count(*)::int AS n FROM rsvps WHERE event_id = $1", [eventId]);
  return r.rows[0].n;
}

export async function rsvpByEmail(schoolSlug: string, eventId: string, email: string): Promise<RsvpResult> {
  if (!validId(eventId)) return { status: "not_found" };
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Same "is past" rule as lib/time.ts isPast(); TBA (no start) is never past.
    const ev = await client.query<{ school_id: number; is_past: boolean }>(
      `SELECT e.school_id, (e.starts_at IS NOT NULL AND COALESCE(e.ends_at, e.starts_at) < now()) AS is_past
         FROM events e JOIN schools s ON s.id = e.school_id
        WHERE s.slug = $1 AND e.id = $2`,
      [schoolSlug, eventId],
    );
    if (ev.rowCount === 0) { await client.query("ROLLBACK"); return { status: "not_found" }; }
    if (ev.rows[0].is_past) { await client.query("ROLLBACK"); return { status: "ended" }; }

    // Find-or-create the user by email. DO UPDATE (a no-op) so RETURNING gives the id either way.
    const user = await client.query<{ id: number }>(
      `INSERT INTO users (school_id, email) VALUES ($1, $2)
       ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
       RETURNING id`,
      [ev.rows[0].school_id, email],
    );
    // UNIQUE (user_id, event_id): a second RSVP keeps one row and just issues a fresh cancel token.
    const token = randomBytes(24).toString("base64url");
    const r = await client.query<{ inserted: boolean }>(
      `INSERT INTO rsvps (user_id, event_id, cancel_token_hash) VALUES ($1, $2, $3)
       ON CONFLICT (user_id, event_id) DO UPDATE SET cancel_token_hash = EXCLUDED.cancel_token_hash
       RETURNING (xmax = 0) AS inserted`,
      [user.rows[0].id, eventId, hashToken(token)],
    );
    const count = await countFor(client, eventId);
    await client.query("COMMIT");
    return { status: "going", count, token, already: !r.rows[0].inserted };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// Removes the RSVP that this token was issued for. Returns the new count (or null if the event id is bad).
export async function cancelRsvp(eventId: string, token: string): Promise<number | null> {
  if (!validId(eventId) || token.length < 20 || token.length > 64) return null;
  await pool.query("DELETE FROM rsvps WHERE event_id = $1 AND cancel_token_hash = $2", [eventId, hashToken(token)]);
  return countFor(pool, eventId);
}

// 20 RSVP actions per IP per 10 minutes. Fails open if Redis is down (the UNIQUE constraint still holds).
export async function allowRsvp(ip: string): Promise<boolean> {
  try {
    const k = `ratelimit:rsvp:${ip}`;
    const n = await redis.incr(k);
    if (n === 1) await redis.expire(k, 600);
    return n <= 20;
  } catch {
    return true;
  }
}
