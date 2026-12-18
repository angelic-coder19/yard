// Builds a one-event iCalendar (.ics) file (RFC 5545) for "Add to calendar".
import { localDay } from "@/lib/time";

type IcsEvent = {
  id: string; title: string; description: string | null; location: string | null;
  startsAt: Date; endsAt: Date | null; timeStated: boolean; timeZone: string; url: string;
};

// RFC 5545 text escaping: backslash, semicolon, comma, newline.
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const utc = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const day = (d: Date, tz: string) => localDay(d, tz).replace(/-/g, "");

// Lines longer than 75 characters are folded: continuation lines start with a space.
function fold(line: string): string {
  const out: string[] = [];
  for (let i = 0; i < line.length; i += 73) out.push((i ? " " : "") + line.slice(i, i + 73));
  return out.join("\r\n");
}

export function buildIcs(e: IcsEvent, now = new Date()): string {
  let when: string[];
  if (e.timeStated) {
    const end = e.endsAt ?? new Date(e.startsAt.getTime() + 2 * 3600_000); // no end given: assume 2 hours
    when = [`DTSTART:${utc(e.startsAt)}`, `DTEND:${utc(end)}`];
  } else {
    // Date only: an all-day event on the campus-local day. DTEND is exclusive, so add a day.
    const endDay = new Date((e.endsAt ?? e.startsAt).getTime() + 24 * 3600_000);
    when = [`DTSTART;VALUE=DATE:${day(e.startsAt, e.timeZone)}`, `DTEND;VALUE=DATE:${day(endDay, e.timeZone)}`];
  }
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Yard//Campus events//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:event-${e.id}@yard`,
    `DTSTAMP:${utc(now)}`,
    ...when,
    `SUMMARY:${esc(e.title)}`,
    ...(e.location ? [`LOCATION:${esc(e.location)}`] : []),
    `DESCRIPTION:${esc([e.description, e.url].filter(Boolean).join("\n\n"))}`,
    `URL:${e.url}`,
    "END:VEVENT", "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
