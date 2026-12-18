// School date row (DESIGN.md §11.3): flat, no image, navy date block. Reads as information, not promotion.
import { ArrowUpRight } from "lucide-react";
import type { SchoolDate } from "@/lib/events";
import { dayBadge } from "@/lib/format";
import { daysUntil, relativeLabel } from "@/lib/time";

const LABEL: Record<string, string> = {
  registration: "Registration", deadline: "Deadline", break: "Break", exams: "Exams", classes: "Classes",
  graduation: "Graduation", financial_aid: "Financial aid", other: "Notice",
};

export function SchoolDateRow({ d, tz, now, calendarLabel }: { d: SchoolDate; tz: string; now: Date; calendarLabel: string }) {
  const badge = dayBadge(d.starts_on, d.ends_on);
  const until = daysUntil(d.starts_on, tz, now);
  const today = until === 0 || (until < 0 && d.ends_on !== null && daysUntil(d.ends_on, tz, now) >= 0);
  const past = daysUntil(d.ends_on ?? d.starts_on, tz, now) < 0;
  const urgent = d.category === "deadline" || d.category === "registration";
  return (
    <li
      className={`flex gap-4 rounded-[var(--radius-card)] border border-line p-5 ${today ? "bg-gold-tint" : "bg-surface"} ${past ? "opacity-60" : ""}`}
    >
      <div className="flex h-[52px] w-[52px] shrink-0 flex-col items-center justify-center rounded-[var(--radius-badge)] bg-ink sm:h-16 sm:w-16">
        <span className="font-display text-[22px] font-extrabold leading-none text-page sm:text-[26px] tabular">{badge.day}</span>
        <span className="t-date-month mt-1 text-line-strong">{badge.month}</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div className="min-w-0">
          <h3 className="text-[17px] font-semibold leading-snug text-ink">{d.title}</h3>
          {d.note && d.note !== d.title && <p className="t-meta mt-0.5 line-clamp-2 text-muted">{d.note}</p>}
          {d.source_url && (
            <a href={d.source_url} target="_blank" rel="noreferrer" className="t-meta mt-1 inline-flex items-center gap-1 text-gold-text hover:underline">
              From the {calendarLabel} <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden />
            </a>
          )}
        </div>
        <div className="mt-2 flex shrink-0 items-center gap-3 sm:mt-0 sm:flex-col sm:items-end sm:gap-1.5">
          <span className={`t-label inline-flex h-7 items-center rounded-full px-3 text-ink ${urgent ? "bg-gold" : "bg-sunken"}`}>
            {LABEL[d.category] ?? "Notice"}
          </span>
          <span className={`t-meta ${today ? "font-semibold text-ink" : "text-muted"}`}>
            {today ? "Today" : relativeLabel(d.starts_on, tz, now)}
          </span>
        </div>
      </div>
    </li>
  );
}
