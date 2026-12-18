// Data access for events and school dates.
import { createHash } from "node:crypto";
import { pool } from "@/lib/db";
import { whenRange, type When } from "@/lib/time";

export type { When };

export type EventSource = "groupme" | "campus_calendar" | "seed" | "manual";

export type NewEvent = {
  schoolSlug: string;
  organization?: string | null;
  title: string;
  description?: string | null;
  location?: string | null;
  startsAt: Date | null; // null = TBA
  endsAt?: Date | null;
  category?: string | null;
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
  starts_at: Date | null;
  ends_at: Date | null;
  category: string | null;
  image_url: string | null;
  source: EventSource;
  source_url: string | null;
  organization: string | null;
  details: Record<string, unknown>;
  created_at: Date;
  is_new: boolean; // added via @yard in the last 10 minutes
  rsvp_count: number;
  is_past: boolean; // same definition as lib/time.ts isPast()
};

// Same event posted twice (two chats, reworded) => same hash. TBA events hash on title alone.
export function contentHash(title: string, startsAt: Date | null): string {
  const normTitle = title.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
  const minute = startsAt ? new Date(Math.floor(startsAt.getTime() / 60000) * 60000).toISOString() : "TBA";
  return createHash("sha256").update(`${normTitle}|${minute}`).digest("hex");
}

export type UpsertResult =
  | { status: "inserted"; id: string }
  | { status: "updated"; id: string }
  | { status: "duplicate"; id: string };

async function schoolId(slug: string, q = pool): Promise<number> {
  const r = await q.query<{ id: number }>("SELECT id FROM schools WHERE slug = $1", [slug]);
  if (r.rowCount === 0) throw new Error(`unknown school: ${slug}`);
  return r.rows[0].id;
}

// The single write path for events. Idempotent per source item; cross-source repeats => "duplicate".
export async function upsertEvent(e: NewEvent): Promise<UpsertResult> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const sid = await schoolId(e.schoolSlug, client as unknown as typeof pool);

    let orgId: number | null = null;
    if (e.organization?.trim()) {
      const org = await client.query<{ id: number }>(
        `INSERT INTO organizations (school_id, name) VALUES ($1, $2)
         ON CONFLICT (school_id, name) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
        [sid, e.organization.trim()],
      );
      orgId = org.rows[0].id;
    }

    const hash = contentHash(e.title, e.startsAt);
    const dup = await client.query<{ id: string; source: string; source_ref: string | null }>(
      "SELECT id, source, source_ref FROM events WHERE school_id = $1 AND content_hash = $2",
      [sid, hash],
    );
    const sameItem = dup.rows[0] && dup.rows[0].source === e.source && dup.rows[0].source_ref === (e.sourceRef ?? null);
    if (dup.rows[0] && !sameItem) {
      await client.query("COMMIT");
      return { status: "duplicate", id: dup.rows[0].id };
    }

    const res = await client.query<{ id: string; inserted: boolean }>(
      `INSERT INTO events (school_id, organization_id, title, description, location, starts_at, ends_at, category,
                           image_url, source, source_ref, source_url, content_hash, details)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       ON CONFLICT (source, source_ref) DO UPDATE SET
         organization_id = EXCLUDED.organization_id, title = EXCLUDED.title,
         description = EXCLUDED.description, location = EXCLUDED.location,
         starts_at = EXCLUDED.starts_at, ends_at = EXCLUDED.ends_at, category = EXCLUDED.category,
         image_url = EXCLUDED.image_url, source_url = EXCLUDED.source_url,
         content_hash = EXCLUDED.content_hash, details = EXCLUDED.details, updated_at = now()
       RETURNING id, (xmax = 0) AS inserted`,
      [
        sid, orgId, e.title.trim(), e.description ?? null, e.location ?? null, e.startsAt, e.endsAt ?? null,
        e.category ?? null, e.imageUrl ?? null, e.source, e.sourceRef ?? null, e.sourceUrl ?? null, hash,
        JSON.stringify(e.details ?? {}),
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

// One query with JOINs + a grouped RSVP count: no N+1 (we never query per event).
const SELECT_EVENTS = `
  SELECT e.id, e.title, e.description, e.location, e.starts_at, e.ends_at, e.category, e.image_url,
         e.source, e.source_url, o.name AS organization, e.details, e.created_at,
         (e.source = 'groupme' AND e.created_at > now() - interval '10 minutes') AS is_new,
         COALESCE(r.n, 0)::int AS rsvp_count,
         (e.starts_at IS NOT NULL AND COALESCE(e.ends_at, e.starts_at) < now()) AS is_past
    FROM events e
    JOIN schools s ON s.id = e.school_id
    LEFT JOIN organizations o ON o.id = e.organization_id
    LEFT JOIN (SELECT event_id, count(*) AS n FROM rsvps GROUP BY event_id) r ON r.event_id = e.id`;

// SQL mirror of lib/time.ts isPast(): (ends_at ?? starts_at) < now, TBA never past.
const IS_PAST = `(e.starts_at IS NOT NULL AND COALESCE(e.ends_at, e.starts_at) < now())`;

export type ListOptions = {
  schoolSlug: string;
  tab: "upcoming" | "past";
  q?: string;
  category?: string;
  when?: When;
  free?: boolean;
  timeZone?: string; // campus time zone, needed for `when`
  today?: string; // campus-local YYYY-MM-DD, needed for `when`
  limit?: number;
  offset?: number;
};

function whereFor(o: ListOptions, params: unknown[]): string {
  params.push(o.schoolSlug);
  const where = [`s.slug = $1`, o.tab === "past" ? IS_PAST : `NOT ${IS_PAST}`];
  if (o.q) {
    params.push(`%${o.q.replace(/[%_\\]/g, (m) => "\\" + m)}%`);
    const p = `$${params.length}`;
    where.push(`(e.title ILIKE ${p} OR e.description ILIKE ${p} OR e.location ILIKE ${p} OR o.name ILIKE ${p})`);
  }
  if (o.category) {
    params.push(o.category);
    where.push(`e.category = $${params.length}`);
  }
  if (o.when && o.timeZone && o.today) {
    const [from, to] = whenRange(o.when, o.today);
    params.push(o.timeZone, from, to);
    const n = params.length;
    where.push(`(e.starts_at AT TIME ZONE $${n - 2})::date BETWEEN $${n - 1}::date AND $${n}::date`);
  }
  if (o.free) where.push(`e.details->>'cost' ILIKE 'free%'`); // only when the source said so
  return where.join(" AND ");
}

export async function listEvents(o: ListOptions): Promise<FeedEvent[]> {
  const params: unknown[] = [];
  const where = whereFor(o, params);
  params.push(o.limit ?? 30, o.offset ?? 0);
  const order = o.tab === "past" ? "e.starts_at DESC" : "e.starts_at ASC NULLS LAST";
  const { rows } = await pool.query<FeedEvent>(
    `${SELECT_EVENTS} WHERE ${where} ORDER BY ${order}, e.id
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  return rows;
}

export async function countEvents(o: ListOptions): Promise<number> {
  const params: unknown[] = [];
  const where = whereFor(o, params);
  const { rows } = await pool.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM events e JOIN schools s ON s.id = e.school_id
       LEFT JOIN organizations o ON o.id = e.organization_id WHERE ${where}`,
    params,
  );
  return rows[0].n;
}

export async function getEvent(schoolSlug: string, id: string): Promise<FeedEvent | null> {
  if (!/^\d{1,18}$/.test(id)) return null;
  const { rows } = await pool.query<FeedEvent>(`${SELECT_EVENTS} WHERE s.slug = $1 AND e.id = $2`, [schoolSlug, id]);
  return rows[0] ?? null;
}

// Hero art per category (DESIGN.md §6.2): the soonest UPCOMING flyer, or null -> brand tile.
// Past flyers are never used. `upcoming` tells the card whether to link to the Upcoming or the
// Past tab, so it never lands on an empty list.
export type HeroArt = { image: string | null; upcoming: boolean };
export async function heroFlyers(schoolSlug: string): Promise<Record<string, HeroArt>> {
  const { rows } = await pool.query<{ category: string; image_url: string | null; upcoming: boolean }>(
    `SELECT DISTINCT ON (e.category) e.category,
            CASE WHEN ${IS_PAST} THEN NULL ELSE e.image_url END AS image_url,
            bool_or(NOT ${IS_PAST}) OVER (PARTITION BY e.category) AS upcoming
       FROM events e JOIN schools s ON s.id = e.school_id
      WHERE s.slug = $1 AND e.category IS NOT NULL
      ORDER BY e.category, (NOT ${IS_PAST} AND e.image_url IS NOT NULL) DESC, e.starts_at ASC NULLS LAST`,
    [schoolSlug],
  );
  return Object.fromEntries(rows.map((r) => [r.category, { image: r.image_url, upcoming: r.upcoming }]));
}

// ---------- school dates ----------

export type SchoolDate = {
  id: number;
  title: string;
  starts_on: string; // YYYY-MM-DD
  ends_on: string | null;
  category: string;
  note: string | null;
  source_url: string | null;
  source_label: string | null;
};

export async function upsertSchoolDate(d: {
  schoolSlug: string; title: string; startsOn: string; endsOn: string | null; category: string;
  note: string | null; sourceUrl: string | null; sourceLabel: string | null;
}): Promise<"inserted" | "updated"> {
  const sid = await schoolId(d.schoolSlug);
  const r = await pool.query<{ inserted: boolean }>(
    `INSERT INTO school_dates (school_id, title, starts_on, ends_on, category, note, source_url, source_label)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT (school_id, title, starts_on) DO UPDATE SET
       ends_on = EXCLUDED.ends_on, category = EXCLUDED.category, note = EXCLUDED.note,
       source_url = EXCLUDED.source_url, source_label = EXCLUDED.source_label
     RETURNING (xmax = 0) AS inserted`,
    [sid, d.title, d.startsOn, d.endsOn, d.category, d.note, d.sourceUrl, d.sourceLabel],
  );
  return r.rows[0].inserted ? "inserted" : "updated";
}

const SELECT_DATES = `
  SELECT d.id, d.title, to_char(d.starts_on, 'YYYY-MM-DD') AS starts_on,
         to_char(d.ends_on, 'YYYY-MM-DD') AS ends_on, d.category, d.note, d.source_url, d.source_label
    FROM school_dates d JOIN schools s ON s.id = d.school_id`;

// `today` is the campus-local YYYY-MM-DD, so "past" follows the campus calendar day.
export async function listSchoolDates(schoolSlug: string, today: string, includePast: boolean, q?: string) {
  const params: unknown[] = [schoolSlug, today];
  let extra = "";
  if (q) {
    params.push(`%${q.replace(/[%_\\]/g, (m) => "\\" + m)}%`);
    extra = ` AND (d.title ILIKE $3 OR d.note ILIKE $3)`;
  }
  const { rows } = await pool.query<SchoolDate>(
    `${SELECT_DATES} WHERE s.slug = $1 ${includePast ? "" : "AND COALESCE(d.ends_on, d.starts_on) >= $2::date"}
     ${includePast ? "AND $2::date IS NOT NULL" : ""} ${extra}
     ORDER BY d.starts_on, d.title`,
    params,
  );
  return rows;
}

export async function nextSchoolDate(schoolSlug: string, today: string): Promise<SchoolDate | null> {
  const { rows } = await pool.query<SchoolDate>(
    `${SELECT_DATES} WHERE s.slug = $1 AND d.starts_on >= $2::date AND d.starts_on <= $2::date + 7
     ORDER BY d.starts_on LIMIT 1`,
    [schoolSlug, today],
  );
  return rows[0] ?? null;
}

export async function categoriesInUse(schoolSlug: string): Promise<string[]> {
  const { rows } = await pool.query<{ category: string }>(
    `SELECT DISTINCT e.category FROM events e JOIN schools s ON s.id = e.school_id
      WHERE s.slug = $1 AND e.category IS NOT NULL`,
    [schoolSlug],
  );
  return rows.map((r) => r.category);
}
