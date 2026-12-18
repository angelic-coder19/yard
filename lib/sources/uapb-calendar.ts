// Calendar adapter for UAPB (configured per campus, DESIGN.md §11.2).
// UAPB's calendar runs the WordPress "The Events Calendar" plugin, which has a public JSON API,
// so this source needs NO AI. Everything it imports is a SCHOOL DATE, not an event.
import { upsertSchoolDate } from "@/lib/events";

const API = "https://uapb.edu/wp-json/tribe/events/v1/events/";

type TribeEvent = {
  id: number;
  title: string;
  description: string;
  url: string;
  start_date: string; // campus-local "2026-10-03 00:00:00"
  end_date: string;
};

function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#039;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");
}
const stripHtml = (s: string) => decodeEntities(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

// Keyword rules, first match wins. Order matters ("Graduation clearance due" is graduation).
const RULES: [string, RegExp][] = [
  ["graduation", /graduat|commencement/i],
  ["financial_aid", /financial|fafsa|\baid\b|tuition|payment|refund/i],
  ["break", /break|holiday|no classes|offices closed/i],
  ["exams", /exam|mid-term week/i],
  ["registration", /registration|enrollment|advising/i],
  ["deadline", /last day|deadline|\bdue\b|withdraw|drop|census|alert/i],
  ["classes", /instruction|classes|first day/i],
];
const categorize = (title: string) => RULES.find(([, re]) => re.test(title))?.[0] ?? "other";

export async function syncUapbCalendar(startDate: string, endDate: string) {
  const counts = { inserted: 0, updated: 0 };
  let page = 1;
  let totalPages = 1;
  do {
    const url = `${API}?start_date=${startDate}&end_date=${endDate}&per_page=50&page=${page}`;
    const res = await fetch(url, { headers: { "User-Agent": "YardCampusEvents/0.1 (student project)" } });
    if (res.status === 404) break; // the API returns 404 when the range is empty
    if (!res.ok) throw new Error(`UAPB calendar returned ${res.status}`);
    const body = (await res.json()) as { events: TribeEvent[]; total_pages: number };
    totalPages = body.total_pages ?? 1;

    for (const ev of body.events) {
      const title = decodeEntities(ev.title).replace(/^\*+/, "").trim();
      const startsOn = ev.start_date.slice(0, 10);
      const endDay = ev.end_date?.slice(0, 10);
      const note = stripHtml(ev.description).slice(0, 300) || null;
      const r = await upsertSchoolDate({
        schoolSlug: "uapb",
        title,
        startsOn,
        endsOn: endDay && endDay !== startsOn ? endDay : null,
        category: categorize(title),
        note,
        sourceUrl: ev.url,
        sourceLabel: "UAPB academic calendar",
      });
      counts[r]++;
    }
    page++;
  } while (page <= totalPages);
  return counts;
}
