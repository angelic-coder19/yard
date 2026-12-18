// Small event pieces: date badge, pills, source chip (DESIGN.md §8.2, §8.6).
import { categoryLabel } from "@/config/categories";
import type { EventSource } from "@/lib/events";

export function DateBadge({ day, month, size = "md" }: { day: string; month: string; size?: "md" | "lg" }) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-[var(--radius-badge)] bg-surface text-ink shadow-[var(--shadow-card)] ${size === "lg" ? "h-14 w-14" : "min-w-12 px-2 py-1.5"}`}
    >
      <span className="t-date-day tabular">{day}</span>
      {month && <span className="t-date-month mt-0.5 text-muted">{month}</span>}
    </div>
  );
}

// Navy date block: the school-date signature; also used on phone cards without a flyer
// (with a gold day number, MOBILE.md §5.2) and in past rows without a thumbnail.
export function NavyDateBlock({ day, month, gold = false }: { day: string; month: string; gold?: boolean }) {
  return (
    <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-[var(--radius-badge)] bg-ink">
      <span className={`font-display text-[22px] font-extrabold leading-none tabular ${gold ? "text-gold" : "text-page"}`}>{day}</span>
      {month && <span className="t-date-month mt-1 text-line-strong">{month}</span>}
    </div>
  );
}

export function CategoryPill({ category }: { category: string | null }) {
  const label = categoryLabel(category);
  if (!label) return null;
  return <span className="t-label inline-flex h-7 items-center rounded-full bg-gold-tint px-3 text-ink">{label}</span>;
}

export type Status = "ended" | "today" | "now" | null;
export function StatusPill({ status }: { status: Status }) {
  if (!status) return null;
  const cls = {
    ended: "bg-surface/90 text-muted",
    today: "bg-gold text-ink",
    now: "bg-ink text-page",
  }[status];
  const text = { ended: "Ended", today: "Today", now: "Happening now" }[status];
  return <span className={`t-label inline-flex h-7 items-center rounded-full px-3 ${cls}`}>{text}</span>;
}

const SOURCE: Record<EventSource, string> = {
  groupme: "via GroupMe",
  campus_calendar: "From school calendar",
  seed: "From an org post",
  manual: "Added on Yard",
};
export function SourceChip({ source }: { source: EventSource }) {
  return (
    <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-sunken px-2.5 text-[12px] font-medium text-muted">
      {SOURCE[source]}
      {source === "groupme" && <span className="rounded bg-gold px-1 text-[11px] font-semibold text-ink">@yard</span>}
    </span>
  );
}
