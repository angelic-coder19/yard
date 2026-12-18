import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, ArrowUpRight, CalendarDays, CalendarPlus, MapPin, Users } from "lucide-react";
import { getCampus } from "@/config/campuses";
import { getEvent, type FeedEvent } from "@/lib/events";
import { badgeParts, formatWhen } from "@/lib/format";
import { requestNow } from "@/lib/time";
import { CategoryPill, DateBadge, SourceChip, StatusPill } from "@/components/events/bits";
import { RsvpButton } from "@/components/events/RsvpButton";
import { Flyer, flyerMeta } from "@/components/events/Flyer";
import { FlyerExpand, type ViewerEvent } from "@/components/events/FlyerViewer";
import { ActionBarMarker, ShareButton } from "@/components/events/DetailBits";
import { statusOf } from "@/components/events/EventCard";
import { ActionLinkButton } from "@/components/events/ActionLinkButton";
import { actionOf } from "@/lib/action-link";

// Open Graph tags so a link pasted in GroupMe previews with the flyer (MOBILE.md §9.1).
export async function generateMetadata({ params }: PageProps<"/events/[id]">): Promise<Metadata> {
  await connection();
  const { id } = await params;
  const campus = getCampus();
  const e = await getEvent(campus.id, id).catch(() => null);
  if (!e) return { title: "Event not found · Yard" };
  const when = formatWhen(e.starts_at, campus.timeZone, e.details?.time_stated !== false);
  const description = [when, e.location].filter(Boolean).join(" · ");
  const meta = flyerMeta(e);
  return {
    title: `${e.title} · Yard`,
    description,
    openGraph: {
      title: e.title,
      description,
      url: `/events/${e.id}`,
      type: "website",
      images: e.image_url ? [{ url: e.image_url, ...(meta ? { width: meta.w, height: meta.h } : {}), alt: `${e.title} flyer` }] : ["/brand/logo-full.png"],
    },
    twitter: { card: e.image_url ? "summary_large_image" : "summary" },
  };
}

export default function EventPage({ params }: PageProps<"/events/[id]">) {
  return (
    <Suspense fallback={<div className="shimmer mx-auto mt-0 h-[62svh] max-w-[1200px] md:mt-8 md:h-[480px] md:rounded-[var(--radius-card)]" />}>
      <EventDetail params={params} />
    </Suspense>
  );
}

const mapsUrl = (place: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;

async function EventDetail({ params }: { params: PageProps<"/events/[id]">["params"] }) {
  await connection();
  const { id } = await params;
  const campus = getCampus();
  const e = await getEvent(campus.id, id);
  if (!e) notFound();
  const now = requestNow();
  const when = formatWhen(e.starts_at, campus.timeZone, e.details?.time_stated !== false, now);
  const ev: ViewerEvent | null = e.image_url
    ? { id: e.id, title: e.title, when, image: e.image_url, upcoming: !e.is_past, count: e.rsvp_count }
    : null;

  return (
    <>
      <MobileDetail e={e} ev={ev} when={when} tz={campus.timeZone} now={now} />
      <DesktopDetail e={e} ev={ev} when={when} />
    </>
  );
}

function MetaRows({ e, when }: { e: FeedEvent; when: string }) {
  return (
    <div className="space-y-3 text-[16px] text-ink">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <p className="tabular flex items-center gap-3"><CalendarDays size={20} strokeWidth={1.75} className="shrink-0 text-muted" aria-hidden />{when}</p>
        {e.starts_at && !e.is_past && (
          <a href={`/events/${e.id}/ics`} className="t-meta inline-flex min-h-11 items-center gap-1.5 pl-8 text-ink underline-offset-4 hover:underline md:pl-0">
            <CalendarPlus size={16} strokeWidth={1.75} aria-hidden /> Add to calendar
          </a>
        )}
      </div>
      {e.location && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <p className="flex items-center gap-3"><MapPin size={20} strokeWidth={1.75} className="shrink-0 text-muted" aria-hidden />{e.location}</p>
          <a href={mapsUrl(e.location)} target="_blank" rel="noreferrer" className="t-meta inline-flex min-h-11 items-center gap-1 pl-8 text-ink underline-offset-4 hover:underline md:pl-0">
            Open in Maps <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden />
          </a>
        </div>
      )}
      {e.organization && <p className="flex items-center gap-3"><Users size={20} strokeWidth={1.75} className="shrink-0 text-muted" aria-hidden />{e.organization}</p>}
    </div>
  );
}

function SourceRow({ e }: { e: FeedEvent }) {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <SourceChip source={e.source} />
      {e.source_url && (
        <a href={e.source_url} target="_blank" rel="noreferrer" className="t-meta inline-flex min-h-11 items-center gap-1 text-ink hover:underline">
          Original post <ArrowUpRight size={14} strokeWidth={1.75} aria-hidden />
        </a>
      )}
    </div>
  );
}

// ---------- phones (MOBILE.md §9) ----------
function MobileDetail({ e, ev, when, tz, now }: { e: FeedEvent; ev: ViewerEvent | null; when: string; tz: string; now: Date }) {
  const badge = badgeParts(e.starts_at, e.ends_at, tz);
  const status = statusOf(e, tz, now);
  const action = e.is_past ? null : actionOf(e.details);
  return (
    <div className="md:hidden">
      {/* 1. Flyer stage: blurred copy behind, whole flyer on top */}
      <div className="relative overflow-hidden bg-ink">
        {e.image_url && ev ? (
          <>
            <div aria-hidden className="absolute inset-0 scale-[1.2] blur-[24px]">
              <Flyer src={e.image_url} alt="" sizes="50vw" />
            </div>
            <div aria-hidden className="absolute inset-0 bg-ink/40" />
            <div className="relative mx-auto h-[62svh] w-full px-4 pb-10 pt-16">
              <div className="relative h-full w-full">
                <Flyer src={e.image_url} alt={`${e.title} flyer`} fit="contain" sizes="100vw" priority className={e.is_past ? "saturate-[.7]" : ""} />
              </div>
            </div>
            <FlyerExpand ev={ev} cover="always" buttonClass="bottom-10 right-4" />
          </>
        ) : (
          <div className="flex h-40 items-center justify-center gap-4 pt-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/yard-avatar.png" alt="" className="h-12 w-12 rounded-xl" />
            <p className="font-display text-[28px] font-extrabold leading-tight text-page tabular">{when}</p>
          </div>
        )}
        {e.image_url && <div className="absolute left-4 top-16 z-[5]"><DateBadge {...badge} /></div>}
        <div className="absolute inset-x-0 top-0 z-20 flex justify-between px-4 pt-[calc(8px+env(safe-area-inset-top))]">
          <Link href="/events" aria-label="All events" className="press flex h-11 w-11 items-center justify-center rounded-full bg-surface/90 text-ink shadow-[var(--shadow-card)]">
            <ArrowLeft size={20} strokeWidth={1.75} aria-hidden />
          </Link>
          <ShareButton title={e.title} id={e.id} className="h-11 w-11 bg-surface/90 text-ink shadow-[var(--shadow-card)]" />
        </div>
      </div>

      {/* 2. Details sheet, overlapping the stage by 24px */}
      <div className="relative z-10 -mt-6 rounded-t-[24px] bg-surface px-4 pb-32 pt-6">
        <div className="flex flex-wrap items-center gap-2">
          <CategoryPill category={e.category} />
          <StatusPill status={status} />
        </div>
        <h1 className="t-h1 mt-3">{e.title}</h1>
        <div className="mt-5"><MetaRows e={e} when={when} /></div>
        {action && <ActionLinkButton action={action} className="mt-6" />}
        {e.description && <p className="mt-6 text-[16px] leading-6 text-muted">{e.description}</p>}
        <div className="mt-6"><SourceRow e={e} /></div>
      </div>

      {/* 3. Sticky action bar */}
      <ActionBarMarker />
      <div className="safe-bottom fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-line bg-surface px-4 pt-3 shadow-[0_-8px_24px_-12px_rgba(12,26,55,0.18)]">
        {e.is_past ? (
          <p className="t-meta flex h-[52px] flex-1 items-center text-muted">This event has ended{e.rsvp_count > 0 ? ` · ${e.rsvp_count} went` : ""}</p>
        ) : (
          <div className="flex-1"><RsvpButton eventId={e.id} count={e.rsvp_count} variant="big" /></div>
        )}
        <ShareButton title={e.title} id={e.id} className="h-[52px] w-[52px] shrink-0 border border-line bg-surface text-ink" />
      </div>
    </div>
  );
}

// ---------- desktop (DESIGN.md §9.3) ----------
function DesktopDetail({ e, ev, when }: { e: FeedEvent; ev: ViewerEvent | null; when: string }) {
  const meta = flyerMeta(e);
  const action = e.is_past ? null : actionOf(e.details);
  return (
    <div className="mx-auto hidden max-w-[1200px] px-6 pt-10 md:block">
      <Link href="/events" className="t-meta inline-flex items-center gap-2 text-muted hover:text-ink">
        <ArrowLeft size={16} strokeWidth={1.75} aria-hidden /> All events
      </Link>
      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,480px)_1fr] lg:gap-16">
        <div
          className="radius-arch relative mx-auto max-h-[80vh] w-full max-w-[480px] overflow-hidden border border-line bg-ink"
          style={{ aspectRatio: meta ? `${meta.w} / ${meta.h}` : "4 / 5", backgroundColor: meta?.color }}
        >
          {e.image_url && ev ? (
            <>
              <Flyer src={e.image_url} alt={`${e.title} flyer`} fit="contain" sizes="480px" priority className={e.is_past ? "saturate-[.7]" : ""} />
              <FlyerExpand ev={ev} cover="always" buttonClass="bottom-5 right-5" />
            </>
          ) : (
            <div className="flex h-full items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/yard-avatar.png" alt="" className="h-24 w-24" />
            </div>
          )}
        </div>
        <div>
          <CategoryPill category={e.category} />
          <h1 className="t-h1 mt-4">{e.title}</h1>
          <div className="mt-6"><MetaRows e={e} when={when} /></div>
          <div className="mt-8 rounded-[var(--radius-card)] border border-line bg-surface p-5">
            {e.is_past ? (
              <p className="t-meta text-muted">This event has ended{e.rsvp_count > 0 ? ` · ${e.rsvp_count} went` : ""}.</p>
            ) : (
              <RsvpButton eventId={e.id} count={e.rsvp_count} variant="detail" className="justify-between" />
            )}
            {action && <ActionLinkButton action={action} className="mt-4" />}
          </div>
          {e.description && <p className="mt-8 max-w-[60ch] text-[16px] leading-[26px] text-muted">{e.description}</p>}
          <div className="mt-8"><SourceRow e={e} /></div>
        </div>
      </div>
    </div>
  );
}
