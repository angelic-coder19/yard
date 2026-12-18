import { Suspense } from "react";
import Link from "next/link";
import { CalendarDays, ChevronRight } from "lucide-react";
import { connection } from "next/server";
import { z } from "zod";
import { getCampus } from "@/config/campuses";
import { EventCard, PastRow, compactFlags } from "@/components/events/EventCard";
import { MobileControls } from "@/components/events/MobileControls";
import { SchoolDateRow } from "@/components/events/SchoolDateRow";
import { EmptyState } from "@/components/events/EmptyState";
import { Toolbar, eventsHref, type TabId } from "@/components/events/Toolbar";
import { ButtonLink } from "@/components/ui/Button";
import { AutoRefresh } from "@/components/ui/AutoRefresh";
import { categoriesInUse, listEvents, listSchoolDates, nextSchoolDate } from "@/lib/events";
import { localDay, relativeLabel, requestNow } from "@/lib/time";
import { monthKey } from "@/lib/format";
import { CATEGORIES, CATEGORY_IDS } from "@/config/categories";
import type { When } from "@/lib/time";

const Query = z.object({
  tab: z.enum(["upcoming", "past", "school"]).catch("upcoming"),
  q: z.string().trim().max(80).catch(""),
  category: z.enum(CATEGORY_IDS).optional().catch(undefined),
  limit: z.coerce.number().int().min(1).max(200).catch(30),
  earlier: z.literal("1").optional().catch(undefined),
  when: z.enum(["today", "week", "weekend"]).optional().catch(undefined),
  free: z.literal("1").optional().catch(undefined),
});

export default function EventsPage({ searchParams }: PageProps<"/events">) {
  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6 md:pt-12">
      <Suspense fallback={<Skeleton />}>
        <EventsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function EventsContent({ searchParams }: { searchParams: PageProps<"/events">["searchParams"] }) {
  await connection();
  const raw = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const p = Query.parse({
    tab: one(raw.tab), q: one(raw.q) ?? "", category: one(raw.category), limit: one(raw.limit),
    earlier: one(raw.earlier), when: one(raw.when), free: one(raw.free),
  });
  const tab = p.tab as TabId;
  const campus = getCampus();
  const now = requestNow();
  const today = localDay(now, campus.timeZone);

  const heading = { upcoming: "Upcoming events", past: "Past events", school: "At your school" }[tab];
  const intro = {
    upcoming: `Everything coming up at ${campus.shortName}, from org events to games and parties.`,
    past: `What already happened at ${campus.shortName}.`,
    school: `Official dates from the ${campus.shortName} academic calendar: registration, deadlines, breaks and exams.`,
  }[tab];

  const inUse = await categoriesInUse(campus.id);
  const when = tab === "upcoming" ? (p.when as When | undefined) : undefined;
  const filters = { category: p.category, when, free: !!p.free };

  return (
    <>
      {tab === "upcoming" && <AutoRefresh everyMs={5000} />}
      <div className="hidden md:block">
        <h1 className="t-h1">{heading}</h1>
        <p className="t-body-lg mt-3 max-w-[60ch] text-muted">{intro}</p>
      </div>
      <Toolbar tab={tab} q={p.q} category={p.category ?? ""} when={when ?? ""} free={!!p.free} categoriesInUse={inUse} />
      <MobileControls
        tab={tab}
        heading={heading}
        q={p.q}
        filters={filters}
        categories={CATEGORIES.filter((c) => inUse.includes(c.id)).map((c) => ({ id: c.id, label: c.label }))}
      />
      <div className="mt-4 md:mt-8">
        {tab === "school" ? (
          <SchoolTab campusId={campus.id} tz={campus.timeZone} today={today} now={now} q={p.q} earlier={!!p.earlier} calendarLabel={campus.calendarLabel} />
        ) : (
          <EventsTab tab={tab} campusId={campus.id} tz={campus.timeZone} today={today} now={now} q={p.q} category={p.category} when={when} free={!!p.free} limit={p.limit} />
        )}
      </div>
    </>
  );
}

async function EventsTab({ tab, campusId, tz, today, now, q, category, when, free, limit }: {
  tab: "upcoming" | "past"; campusId: string; tz: string; today: string; now: Date; q: string;
  category?: string; when?: When; free: boolean; limit: number;
}) {
  const [events, next] = await Promise.all([
    listEvents({ schoolSlug: campusId, tab, q: q || undefined, category, when, free, timeZone: tz, today, limit: limit + 1 }),
    tab === "upcoming" ? nextSchoolDate(campusId, today) : Promise.resolve(null),
  ]);
  const more = events.length > limit;
  const shown = events.slice(0, limit);
  const compact = compactFlags(shown);

  return (
    <>
      {next && (
        <>
          {/* desktop: pill strip */}
          <Link href={eventsHref({ tab: "school" })} className="t-meta mb-6 hidden items-center justify-between rounded-full border border-line bg-surface px-5 py-3 text-ink hover:bg-sunken md:flex">
            <span>Next school date: <strong className="font-semibold">{next.title}</strong> · {relativeLabel(next.starts_on, tz, now)}</span>
            <span aria-hidden>→</span>
          </Link>
          {/* phones: one 48px line, never wraps (MOBILE.md §4.2) */}
          <Link href={eventsHref({ tab: "school" })} className="press t-meta mb-4 flex h-12 items-center gap-2 rounded-[var(--radius-field)] border border-line bg-surface px-3 text-ink md:hidden">
            <CalendarDays size={16} strokeWidth={1.75} aria-hidden className="shrink-0 text-muted" />
            <strong className="shrink-0 font-semibold">{relativeLabel(next.starts_on, tz, now)}</strong>
            <span aria-hidden className="shrink-0 text-muted">·</span>
            <span className="min-w-0 flex-1 truncate">{next.title}</span>
            <ChevronRight size={18} strokeWidth={1.75} aria-hidden className="shrink-0 text-muted" />
          </Link>
        </>
      )}
      {shown.length === 0 ? (
        q ? (
          <EmptyState title={`No events match “${q}”`} body="Try a different word, or clear the search." action={<ButtonLink href={eventsHref({ tab })} variant="ghost">Clear search</ButtonLink>} />
        ) : tab === "upcoming" ? (
          <EmptyState title="That's everything for now" body="New events show up here as soon as orgs post them." action={<ButtonLink href={eventsHref({ tab: "past" })} variant="secondary">See past events</ButtonLink>} />
        ) : (
          <EmptyState title="Nothing in the past yet" body="Events move here after they end." />
        )
      ) : (
        <>
          <div className={`grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 lg:grid-cols-3 xl:gap-8 ${tab === "past" ? "hidden md:grid" : "grid"}`}>
            {shown.map((e, i) => (
              <EventCard key={e.id} e={e} tz={tz} now={now} compact={compact[i]} index={i} />
            ))}
          </div>
          {/* phones: past events are dense rows (MOBILE.md §5.3) */}
          {tab === "past" && (
            <div className="flex flex-col gap-3 md:hidden">
              {shown.map((e) => <PastRow key={e.id} e={e} tz={tz} now={now} />)}
            </div>
          )}
        </>
      )}
      {more && (
        <div className="mt-10 flex justify-center">
          <ButtonLink href={`${eventsHref({ tab, q, category, when, free })}${eventsHref({ tab, q, category, when, free }).includes("?") ? "&" : "?"}limit=${limit + 30}`} variant="secondary">
            Load more
          </ButtonLink>
        </div>
      )}
    </>
  );
}

async function SchoolTab({ campusId, tz, today, now, q, earlier, calendarLabel }: {
  campusId: string; tz: string; today: string; now: Date; q: string; earlier: boolean; calendarLabel: string;
}) {
  const dates = await listSchoolDates(campusId, today, earlier, q || undefined);
  const groups = new Map<string, typeof dates>();
  for (const d of dates) {
    const k = monthKey(d.starts_on);
    groups.set(k, [...(groups.get(k) ?? []), d]);
  }
  const earlierHref = `${eventsHref({ tab: "school", q })}&earlier=1`;
  return (
    <>
      {!earlier && (
        <div className="mb-6">
          <ButtonLink href={earlierHref} variant="ghost">Show earlier dates this term</ButtonLink>
        </div>
      )}
      {dates.length === 0 ? (
        <EmptyState title="No school dates yet" body="We'll show your school's academic calendar here once it's connected." />
      ) : (
        <div className="flex flex-col gap-10">
          {[...groups.entries()].map(([month, rows]) => (
            <section key={month}>
              <h2 className="stick-month z-10 border-b border-line bg-page py-2 font-display text-[22px] font-extrabold">{month}</h2>
              <ul className="mt-4 flex flex-col gap-3">
                {rows.map((d) => <SchoolDateRow key={d.id} d={d} tz={tz} now={now} calendarLabel={calendarLabel} />)}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

function Skeleton() {
  return (
    <div aria-hidden>
      <div className="shimmer h-12 w-72 rounded-xl" />
      <div className="shimmer mt-4 h-6 w-[min(60ch,100%)] rounded-lg" />
      <div className="mt-16 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
            <div className="shimmer aspect-[16/10]" />
            <div className="space-y-3 p-6"><div className="shimmer h-5 w-3/4 rounded" /><div className="shimmer h-4 w-1/2 rounded" /></div>
          </div>
        ))}
      </div>
    </div>
  );
}
