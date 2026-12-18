// Date formatting (DESIGN.md §13): "Wed, Dec 2 · 6:30 PM", campus time zone, year only if not this year.

function parts(d: Date, tz: string, o: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-US", { timeZone: tz, ...o }).format(d);
}
const year = (d: Date, tz: string) => parts(d, tz, { year: "numeric" });

export function formatWhen(d: Date | null, tz: string, timeStated = true, now: Date = new Date()): string {
  if (!d) return "To be announced";
  const showYear = year(d, tz) !== year(now, tz);
  const day = parts(d, tz, { weekday: "short", month: "short", day: "numeric", ...(showYear ? { year: "numeric" } : {}) });
  if (!timeStated) return day;
  return `${day} · ${parts(d, tz, { hour: "numeric", minute: "2-digit" })}`;
}

// Date badge pieces: { day: "17", month: "SEPT" } or a range "2–12".
export function badgeParts(start: Date | null, end: Date | null, tz: string): { day: string; month: string } {
  if (!start) return { day: "TBA", month: "" };
  const d1 = parts(start, tz, { day: "numeric" });
  const m1 = parts(start, tz, { month: "short" }).toUpperCase();
  if (end) {
    const d2 = parts(end, tz, { day: "numeric" });
    const m2 = parts(end, tz, { month: "short" }).toUpperCase();
    const sameDay = d1 === d2 && m1 === m2;
    if (!sameDay && m1 === m2 && end.getTime() - start.getTime() > 20 * 3600_000) return { day: `${d1}–${d2}`, month: m1 };
  }
  return { day: d1, month: m1 };
}

// Same, for YYYY-MM-DD school dates.
export function dayBadge(startsOn: string, endsOn: string | null): { day: string; month: string } {
  const s = new Date(startsOn + "T12:00:00Z");
  const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...o }).format(d);
  const month = fmt(s, { month: "short" }).toUpperCase();
  if (endsOn && endsOn !== startsOn) {
    const e = new Date(endsOn + "T12:00:00Z");
    return { day: `${s.getUTCDate()}–${e.getUTCDate()}`, month };
  }
  return { day: String(s.getUTCDate()), month };
}

export function monthKey(isoDay: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", year: "numeric" }).format(
    new Date(isoDay + "T12:00:00Z"),
  );
}
