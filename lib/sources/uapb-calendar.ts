// Source: the UAPB campus calendar (WordPress "The Events Calendar" plugin).
// It exposes a public JSON API, so this source needs NO AI: the data is already structured.
import { upsertEvent, type UpsertResult } from "@/lib/events";

const API = "https://uapb.edu/wp-json/tribe/events/v1/events/";

type TribeEvent = {
  id: number;
  title: string;
  description: string;
  url: string;
  all_day: boolean;
  utc_start_date: string; // "2026-10-03 00:00:00" (UTC)
  utc_end_date: string;
  image: false | { url: string };
  venue: [] | { venue?: string; address?: string };
  organizer: { organizer?: string }[];
  categories: { name: string }[];
  cost: string;
};

function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#039;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");
}

function stripHtml(s: string): string {
  return decodeEntities(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

const utc = (s: string) => new Date(s.replace(" ", "T") + "Z");

export async function syncUapbCalendar(startDate: string, endDate: string) {
  const counts: Record<UpsertResult["status"], number> = { inserted: 0, updated: 0, duplicate: 0 };
  let page = 1;
  let totalPages = 1;

  do {
    const url = `${API}?start_date=${startDate}&end_date=${endDate}&per_page=50&page=${page}`;
    const res = await fetch(url, { headers: { "User-Agent": "YardCampusEvents/0.1 (student project)" } });
    if (res.status === 404) break; // the API returns 404 when there are no events in range
    if (!res.ok) throw new Error(`UAPB calendar returned ${res.status}`);
    const body = (await res.json()) as { events: TribeEvent[]; total_pages: number };
    totalPages = body.total_pages ?? 1;

    for (const ev of body.events) {
      const venue = Array.isArray(ev.venue) ? undefined : ev.venue;
      const result = await upsertEvent({
        schoolSlug: "uapb",
        organization: ev.organizer?.[0]?.organizer ? decodeEntities(ev.organizer[0].organizer) : "UAPB",
        title: decodeEntities(ev.title),
        description: stripHtml(ev.description).slice(0, 2000) || null,
        location: venue?.venue ? decodeEntities(venue.venue) : null,
        startsAt: utc(ev.utc_start_date),
        endsAt: ev.utc_end_date ? utc(ev.utc_end_date) : null,
        imageUrl: ev.image ? ev.image.url : null,
        source: "campus_calendar",
        sourceRef: `uapb:${ev.id}`, // stable id => re-running the sync never duplicates
        sourceUrl: ev.url,
        details: { all_day: ev.all_day, categories: ev.categories.map((c) => c.name), cost: ev.cost || null },
      });
      counts[result.status]++;
    }
    page++;
  } while (page <= totalPages);

  return counts;
}
