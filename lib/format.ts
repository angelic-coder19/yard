// Date formatting shared by the feed UI and Yard's chat replies (always in the school's timezone).
export function formatWhen(d: Date, tz: string, timeStated = true): string {
  const opts: Intl.DateTimeFormatOptions = { timeZone: tz, weekday: "short", month: "short", day: "numeric" };
  if (timeStated) Object.assign(opts, { hour: "numeric", minute: "2-digit" });
  return new Intl.DateTimeFormat("en-US", opts).format(d);
}
