import type { FeedEvent } from "@/lib/events";
import { formatWhen } from "@/lib/format";

const SOURCE_LABEL: Record<FeedEvent["source"], string> = {
  groupme: "via GroupMe · @yard",
  campus_calendar: "UAPB Calendar",
  seed: "Instagram / flyer",
  manual: "Added on Yard",
};

export function EventCard({ e, tz, isNew }: { e: FeedEvent; tz: string; isNew: boolean }) {
  const timeStated = e.details?.time_stated !== false && e.details?.all_day !== true;
  return (
    <article
      className={`group flex overflow-hidden rounded-2xl border-2 border-navy/10 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${isNew ? "yard-new border-gold" : ""}`}
    >
      <div className="relative w-28 shrink-0 bg-navy sm:w-36">
        {e.image_url ? (
          // Flyers come from many hosts (GroupMe, uapb.edu, local seed files); a plain img keeps the demo simple.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={e.image_url} alt="" className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <div className="flex h-full min-h-28 items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/yard-avatar.png" alt="" className="w-16 opacity-90" />
          </div>
        )}
        {isNew && (
          <span className="absolute left-2 top-2 rounded-full bg-gold px-2 py-0.5 font-display text-xs font-bold text-navy">
            NEW
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1 p-4">
        <p className="font-display text-sm font-semibold uppercase tracking-wide text-gold">
          {formatWhen(new Date(e.starts_at), tz, timeStated)}
        </p>
        <h3 className="font-display text-xl font-bold leading-tight">{e.title}</h3>
        {e.organization && <p className="text-sm font-semibold text-navy/70">{e.organization}</p>}
        {e.location && <p className="text-sm text-navy/70">📍 {e.location}</p>}
        {e.description && <p className="mt-1 line-clamp-2 text-sm text-navy/80">{e.description}</p>}
        <div className="mt-auto flex items-center justify-between pt-2 text-xs text-navy/50">
          <span className="rounded-full bg-cream px-2 py-0.5 font-semibold">{SOURCE_LABEL[e.source]}</span>
          {e.source_url && (
            <a href={e.source_url} target="_blank" rel="noreferrer" className="font-semibold underline-offset-2 hover:underline">
              Original post ↗
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
