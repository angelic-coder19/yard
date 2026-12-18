// Event card (DESIGN.md §8.6; phone layout MOBILE.md §5.1–5.2).
// Whole card is a link via a "stretched" title link; the flyer opener and RSVP sit above it (z-10).
import Link from "next/link";
import { CalendarDays, MapPin } from "lucide-react";
import type { FeedEvent } from "@/lib/events";
import { badgeParts, formatWhen } from "@/lib/format";
import { isHappeningNow, isToday } from "@/lib/time";
import { categoryLabel } from "@/config/categories";
import { CategoryPill, DateBadge, NavyDateBlock, SourceChip, StatusPill, type Status } from "./bits";
import { Flyer, cardRatio, flyerMeta } from "./Flyer";
import { FlyerExpand } from "./FlyerViewer";
import { RsvpButton } from "./RsvpButton";

export function statusOf(e: FeedEvent, tz: string, now: Date): Status {
  if (e.is_past) return "ended";
  const t = { startsAt: e.starts_at, endsAt: e.ends_at };
  if (isHappeningNow(t, now)) return "now";
  if (isToday(e.starts_at, tz, now)) return "today";
  return null;
}

export function EventCard({ e, tz, now, compact = false, index = 0 }: {
  e: FeedEvent; tz: string; now: Date; compact?: boolean; index?: number;
}) {
  const status = statusOf(e, tz, now);
  const badge = badgeParts(e.starts_at, e.ends_at, tz);
  const timeStated = e.details?.time_stated !== false;
  const when = formatWhen(e.starts_at, tz, timeStated, now);
  const cost = typeof e.details?.cost === "string" ? (e.details.cost as string) : null;
  const meta = flyerMeta(e);
  const upcoming = !e.is_past;

  const metaLines = (
    <>
      <p className="t-meta tabular flex items-center gap-2 text-ink">
        <CalendarDays size={16} strokeWidth={1.75} aria-hidden className="shrink-0 text-muted" />
        <span className="truncate">{when}</span>
      </p>
      {e.location && (
        <p className="t-meta mt-1.5 flex items-center gap-2 text-ink">
          <MapPin size={16} strokeWidth={1.75} aria-hidden className="shrink-0 text-muted" />
          <span className="truncate">{e.location}</span>
        </p>
      )}
    </>
  );

  return (
    <article
      style={index < 9 ? { animationDelay: `${index * 40}ms` } : undefined}
      className={`fade-up group relative flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-[var(--shadow-card)] transition-[transform,box-shadow] duration-[120ms] ease-[var(--ease)] [@media(hover:hover)]:hover:-translate-y-0.5 [@media(hover:hover)]:hover:shadow-[var(--shadow-lift)] ${e.is_new ? "arrive" : ""}`}
    >
      {/* Image block. Phones: the flyer's own shape (1:1..4:5), capped at 62svh. Desktop: 16:10. */}
      {!compact && (
        <div
          style={{ "--ar": cardRatio(meta), backgroundColor: meta?.color } as React.CSSProperties}
          className={`relative max-h-[62svh] overflow-hidden bg-ink [aspect-ratio:var(--ar)] md:max-h-none md:[aspect-ratio:16/10] ${e.image_url ? "" : "hidden md:block"}`}
        >
          {e.image_url ? (
            <>
              <Flyer
                src={e.image_url}
                alt={`${e.title} flyer`}
                sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 400px"
                priority={index === 0}
                className={e.is_past ? "saturate-[.7]" : ""}
              />
              <FlyerExpand ev={{ id: e.id, title: e.title, when, image: e.image_url, upcoming, count: e.rsvp_count }} />
            </>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/yard-avatar.png" alt="" className="h-14 w-14" />
              {categoryLabel(e.category) && <span className="t-label text-line-strong">{categoryLabel(e.category)}</span>}
            </div>
          )}
          <div className="absolute left-3 top-3 z-[5]"><DateBadge {...badge} /></div>
          <div className="absolute right-3 top-3 z-[5] flex gap-2">
            {e.is_new && <span className="t-label inline-flex h-7 items-center rounded-full bg-gold px-3 text-ink">New</span>}
            <StatusPill status={status} />
          </div>
        </div>
      )}

      <div className={`flex flex-1 gap-4 p-4 md:p-6 ${compact ? "md:flex-row" : ""} flex-col`}>
        {compact && <div className="hidden shrink-0 md:block"><DateBadge {...badge} size="lg" /></div>}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {/* Phones without a flyer: navy date block inline with the pill (MOBILE.md §5.2) */}
          {!e.image_url && (
            <div className="flex items-center gap-3 md:hidden">
              <NavyDateBlock {...badge} gold />
              <div className="flex flex-wrap items-center gap-2">
                <CategoryPill category={e.category} />
                {cost && <span className="t-meta text-muted">{cost}</span>}
                <StatusPill status={status} />
              </div>
            </div>
          )}
          {(e.category || cost || (compact && status)) && (
            <div className={`flex-wrap items-center gap-2 ${e.image_url ? "flex" : "hidden md:flex"}`}>
              <CategoryPill category={e.category} />
              {cost && <span className="t-meta text-muted">{cost}</span>}
              {compact && <StatusPill status={status} />}
            </div>
          )}
          <h3 className="t-h3 line-clamp-2">
            <Link href={`/events/${e.id}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
              {e.title}
            </Link>
          </h3>
          {e.organization && <p className="t-meta text-muted">{e.organization}</p>}

          {/* Phones: date + place before the description, then the big RSVP button (MOBILE.md §5.1) */}
          <div className="md:hidden">{metaLines}</div>
          {e.description && <p className="line-clamp-2 text-[16px] leading-6 text-muted md:leading-[26px]">{e.description}</p>}
          {upcoming && <RsvpButton eventId={e.id} count={e.rsvp_count} variant="big" className="mt-2 md:hidden" />}
          <div className="mt-1 md:hidden"><SourceChip source={e.source} /></div>

          {/* Desktop footer */}
          <div className="mt-auto hidden border-t border-line pt-4 md:block">
            {metaLines}
            <div className="mt-4 flex min-h-11 items-center justify-between gap-2">
              <SourceChip source={e.source} />
              {upcoming ? (
                <RsvpButton eventId={e.id} count={e.rsvp_count} variant="pill" />
              ) : (
                e.rsvp_count > 0 && <span className="t-meta tabular text-muted">{e.rsvp_count} went</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

// Past events on phones: dense 108px rows (MOBILE.md §5.3).
export function PastRow({ e, tz, now }: { e: FeedEvent; tz: string; now: Date }) {
  const badge = badgeParts(e.starts_at, e.ends_at, tz);
  const when = formatWhen(e.starts_at, tz, e.details?.time_stated !== false, now);
  return (
    <article className="relative flex min-h-[108px] items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-3">
      <div className="relative h-[84px] w-[84px] shrink-0 overflow-hidden rounded-[14px] bg-ink">
        {e.image_url ? (
          <Flyer src={e.image_url} alt="" sizes="84px" className="saturate-[.7]" />
        ) : (
          <div className="flex h-full items-center justify-center"><NavyDateBlock {...badge} /></div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-2 text-[16px] font-semibold leading-snug text-ink">
            <Link href={`/events/${e.id}`} className="after:absolute after:inset-0 after:content-['']">{e.title}</Link>
          </h3>
          <span className="t-label shrink-0 pt-0.5 text-muted">Ended</span>
        </div>
        <p className="t-meta tabular mt-1 truncate text-muted">{when}</p>
        {e.location && <p className="t-meta truncate text-muted">{e.location}</p>}
        {e.rsvp_count > 0 && <p className="t-meta tabular text-muted">{e.rsvp_count} went</p>}
      </div>
    </article>
  );
}

// Desktop: use the compact variant for runs of 3+ consecutive events without a flyer (DESIGN.md §7).
export function compactFlags(events: FeedEvent[]): boolean[] {
  const flags = events.map(() => false);
  let i = 0;
  while (i < events.length) {
    if (events[i].image_url) { i++; continue; }
    let j = i;
    while (j < events.length && !events[j].image_url) j++;
    if (j - i >= 3) for (let k = i; k < j; k++) flags[k] = true;
    i = j;
  }
  return flags;
}
