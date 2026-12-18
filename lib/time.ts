// One shared definition of "past", "today", and relative labels (DESIGN.md §10.1).
// Times are stored and compared in UTC; calendar-day logic uses the campus time zone.

export type Timed = { startsAt: Date | null; endsAt: Date | null };

// isPast(item, now) = (endsAt ?? startsAt) < now.  TBA (no date) is never past.
export function isPast(item: Timed, now: Date = new Date()): boolean {
  const end = item.endsAt ?? item.startsAt;
  if (!end) return false;
  return end.getTime() < now.getTime();
}

export function isHappeningNow(item: Timed, now: Date = new Date()): boolean {
  if (!item.startsAt || !item.endsAt) return false;
  return item.startsAt <= now && now <= item.endsAt;
}

// "YYYY-MM-DD" of an instant, in a time zone.
export function localDay(d: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export function isToday(d: Date | null, timeZone: string, now: Date = new Date()): boolean {
  return !!d && localDay(d, timeZone) === localDay(now, timeZone);
}

// Whole calendar days from today (campus-local) to a YYYY-MM-DD date.
export function daysUntil(isoDay: string, timeZone: string, now: Date = new Date()): number {
  const today = Date.parse(localDay(now, timeZone) + "T00:00:00Z");
  return Math.round((Date.parse(isoDay + "T00:00:00Z") - today) / 86_400_000);
}

// "Today", "Tomorrow", "in 3 days", "in 2 weeks", or "Dec 12" when >30 days out / in the past.
export function relativeLabel(isoDay: string, timeZone: string, now: Date = new Date()): string {
  const n = daysUntil(isoDay, timeZone, now);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n > 1 && n < 14) return `in ${n} days`;
  if (n >= 14 && n <= 30) return `in ${Math.round(n / 7)} weeks`;
  const d = new Date(isoDay + "T12:00:00Z");
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(d);
}

// The request's "now". Kept in one place so every component on a page agrees on it.
export function requestNow(): Date {
  return new Date();
}

// ---------- "When" filter (MOBILE.md §6) ----------
export type When = "today" | "week" | "weekend";

// "2026-12-02" + n days, as a date string (pure calendar math, no time zones involved).
export function addDays(day: string, n: number): string {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Campus-local date range for the "When" filter. Weekend = Fri..Sun (the coming one, or this one if we're in it).
export function whenRange(when: When, today: string): [string, string] {
  if (when === "today") return [today, today];
  if (when === "week") return [today, addDays(today, 6)];
  const dow = new Date(today + "T00:00:00Z").getUTCDay(); // 0 Sun .. 6 Sat
  if (dow === 0) return [today, today];
  if (dow >= 5) return [today, addDays(today, 7 - dow)];
  return [addDays(today, 5 - dow), addDays(today, 7 - dow)];
}

