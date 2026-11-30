// Data access for events: the feed query and the one write path every source uses.
import { createHash } from "node:crypto";
import { pool } from "@/lib/db";

export type EventSource = "groupme" | "campus_calendar" | "seed" | "manual";

export type NewEvent = {
  schoolSlug: string;
  organization?: string | null;
  title: string;
  description?: string | null;
  location?: string | null;
  startsAt: Date;
  endsAt?: Date | null;
  imageUrl?: string | null;
  source: EventSource;
  sourceRef?: string | null;
  sourceUrl?: string | null;
  details?: Record<string, unknown>;
};

export type FeedEvent = {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  starts_at: Date;
  ends_at: Date | null;
  image_url: string | null;
  source: EventSource;
  source_url: string | null;
  organization: string | null;
  details: Record<string, unknown>;
  created_at: Date;
  is_new: boolean; // added via @yard in the last 10 minutes (drives the NEW badge)
};

// Same event posted in two chats (or once in chat, once on the calendar) => same hash.
// Normalize: lowercase, collapse whitespace, strip punctuation; start time rounded to the minute.
export function contentHash(title: string, startsAt: Date): string {
  const normTitle = title.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
  const minute = new Date(Math.floor(startsAt.getTime() / 60000) * 60000).toISOString();
  return createHash("sha256").update(`${normTitle}|${minute}`).digest("hex");
}

export type UpsertResult =
  | { status: "inserted"; id: string }
  | { status: "updated"; id: string }
  | { status: "duplicate"; id: string };

// The single write path. Idempotent: the same source item twice updates in place,
// and the same event from a different message is reported as a duplicate.
export async function upsertEvent(e: NewEvent): Promise<UpsertResult> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const school = await client.query<{ id: number }>("SELECT id FROM schools WHERE slug = $1", [e.schoolSlug]);
    if (school.rowCount === 0) throw new Error(`unknown school: ${e.schoolSlug}`);
    const schoolId = school.rows[0].id;

    let orgId: number | null = null;
    if (e.organization?.trim()) {
      const org = await client.query<{ id: number }>(
        `INSERT INTO organizations (school_id, name) VALUES ($1, $2)
         ON CONFLICT (school_id, name) DO UPDATE SET name = EXCLUDED.name
         RETURNING id`,
        [schoolId, e.organization.trim()],
      );
      orgId = org.rows[0].id;
    }

    const hash = contentHash(e.title, e.startsAt);

    // Already have this exact event from somewhere else?
    const dup = await client.query<{ id: string; source: string; source_ref: string | null }>(
      "SELECT id, source, source_ref FROM events WHERE school_id = $1 AND content_hash = $2",
      [schoolId, hash],
    );
    const sameItem = dup.rows[0] && dup.rows[0].source === e.source && dup.rows[0].source_ref === (e.sourceRef ?? null);
    if (dup.rows[0] && !sameItem) {
      await client.query("COMMIT");
      return { status: "duplicate", id: dup.rows[0].id };
    }

    const res = await client.query<{ id: string; inserted: boolean }>(
      `INSERT INTO events (school_id, organization_id, title, description, location, starts_at, ends_at,
                           image_url, source, source_ref, source_url, content_hash, details)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       ON CONFLICT (source, source_ref) DO UPDATE SET
         organization_id = EXCLUDED.organization_id, title = EXCLUDED.title,
         description = EXCLUDED.description, location = EXCLUDED.location,
         starts_at = EXCLUDED.starts_at, ends_at = EXCLUDED.ends_at, image_url = EXCLUDED.image_url,
         source_url = EXCLUDED.source_url, content_hash = EXCLUDED.content_hash,
         details = EXCLUDED.details, updated_at = now()
       RETURNING id, (xmax = 0) AS inserted`,
      [
        schoolId, orgId, e.title.trim(), e.description ?? null, e.location ?? null,
        e.startsAt, e.endsAt ?? null, e.imageUrl ?? null, e.source, e.sourceRef ?? null,
        e.sourceUrl ?? null, hash, JSON.stringify(e.details ?? {}),
      ],
    );
    await client.query("COMMIT");
    return { status: res.rows[0].inserted ? "inserted" : "updated", id: res.rows[0].id };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

const FEED_COLUMNS = `
  e.id, e.title, e.description, e.location, e.starts_at, e.ends_at, e.image_url,
  e.source, e.source_url, o.name AS organization, e.details, e.created_at,
  (e.source = 'groupme' AND e.created_at > now() - interval '10 minutes') AS is_new`;

// The hot path. One query with a JOIN (no N+1: we never query per event for its org).
export async function upcomingFeed(schoolSlug: string, limit = 20, from = new Date()): Promise<FeedEvent[]> {
  const { rows } = await pool.query<FeedEvent>(
    `SELECT ${FEED_COLUMNS}
       FROM events e
       JOIN schools s ON s.id = e.school_id
       LEFT JOIN organizations o ON o.id = e.organization_id
      WHERE s.slug = $1 AND COALESCE(e.ends_at, e.starts_at) >= $2
      ORDER BY e.starts_at
      LIMIT $3`,
    [schoolSlug, from, limit],
  );
  return rows;
}

export async function recentPast(schoolSlug: string, limit = 12, before = new Date()): Promise<FeedEvent[]> {
  const { rows } = await pool.query<FeedEvent>(
    `SELECT ${FEED_COLUMNS}
       FROM events e
       JOIN schools s ON s.id = e.school_id
       LEFT JOIN organizations o ON o.id = e.organization_id
      WHERE s.slug = $1 AND COALESCE(e.ends_at, e.starts_at) < $2
      ORDER BY e.starts_at DESC
      LIMIT $3`,
    [schoolSlug, before, limit],
  );
  return rows;
}
