import { Suspense } from "react";
import { connection } from "next/server";
import { getCampus } from "@/config/campuses";
import { CATEGORIES } from "@/config/categories";
import { HangingHero, type HeroCard } from "@/components/hanging-hero/HangingHero";
import type { DeckCard } from "@/components/hanging-hero/FlyerDeck";
import { badgeParts, formatWhen } from "@/lib/format";
import { EventCard, compactFlags } from "@/components/events/EventCard";
import { EmptyState } from "@/components/events/EmptyState";
import { ButtonLink } from "@/components/ui/Button";
import { AutoRefresh } from "@/components/ui/AutoRefresh";
import { categoriesInUse, heroFlyers, listEvents } from "@/lib/events";
import { requestNow } from "@/lib/time";

export default function Home() {
  const campus = getCampus();
  return (
    <>
      <Suspense fallback={<div style={{ minHeight: "min(100svh, 900px)" }} />}>
        <Hero />
      </Suspense>

      <section className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <h2 className="t-h2">Happening this week</h2>
        <Suspense fallback={<div className="shimmer mt-6 h-72 rounded-[var(--radius-card)]" />}>
          <ThisWeek />
        </Suspense>
      </section>

      <section id="organizers" className="mx-auto mt-16 max-w-[1200px] scroll-mt-24 px-4 sm:px-6 md:mt-24">
        <div className="flex items-center gap-10 rounded-[var(--radius-card)] bg-ink p-6 text-page sm:p-12">
          <div className="flex-1">
            <h2 className="t-h2 text-page">Post like you always do.</h2>
            <p className="t-body-lg mt-3 max-w-[56ch] text-line-strong">
              Yard lives in your org&apos;s group chat. No new app, no forms. Students at {campus.shortName} see your event even if they&apos;re not in your chat.
            </p>
            <ol className="mt-8 grid gap-4 sm:grid-cols-3">
              {["Post your flyer in the group chat", "Type @yard", "Yard adds it and confirms in the chat"].map((s, i) => (
                <li key={s} className="flex items-start gap-3 rounded-[var(--radius-card)] bg-ink-2 p-5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gold font-display text-lg font-extrabold text-ink">{i + 1}</span>
                  <span className="pt-1 text-[16px] font-medium leading-snug">
                    {s === "Type @yard" ? (<>Type <span className="rounded bg-gold px-1.5 font-semibold text-ink">@yard</span></>) : s}
                  </span>
                </li>
              ))}
            </ol>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-mono.png" alt="" className="hidden w-64 shrink-0 rounded-[var(--radius-card)] lg:block" />
        </div>
      </section>
    </>
  );
}

async function Hero() {
  await connection();
  const campus = getCampus();
  const now = requestNow();
  const [inUse, flyers, upcoming] = await Promise.all([
    categoriesInUse(campus.id), heroFlyers(campus.id), listEvents({ schoolSlug: campus.id, tab: "upcoming", limit: 40 }),
  ]);
  // Categories with upcoming events first, then ones with only past events, then the rest (config order).
  const rank = (id: string) => (flyers[id]?.upcoming ? 0 : inUse.includes(id) ? 1 : 2);
  const ordered = [...CATEGORIES].sort((a, b) => rank(a.id) - rank(b.id));
  const cards: HeroCard[] = ordered.slice(0, 8).map((c) => ({
    category: c.id, label: c.label, image: flyers[c.id]?.image ?? null,
    href: flyers[c.id] && !flyers[c.id].upcoming ? `/events?tab=past&category=${c.id}` : `/events?category=${c.id}`,
  }));

  // Phone deck: the next 8 upcoming events with flyers, soonest first (MOBILE.md §3.2).
  const deck: DeckCard[] = upcoming.filter((e) => e.image_url).slice(0, 8).map((e) => ({
    key: e.id, href: `/events/${e.id}`, title: e.title, image: e.image_url,
    when: formatWhen(e.starts_at, campus.timeZone, e.details?.time_stated !== false, now),
    ...badgeParts(e.starts_at, e.ends_at, campus.timeZone), category: e.category ?? "campus_life", tile: 0,
  }));
  // Fewer than 3 flyers: fill with brand tiles titled with the category name.
  for (const [i, c] of ordered.entries()) {
    if (deck.length === 0 || deck.length >= 3) break;
    deck.push({ key: `tile-${c.id}`, href: `/events?category=${c.id}`, title: c.label, image: null, when: null, day: "", month: "", category: c.id, tile: i });
  }
  return <HangingHero cards={cards} deck={deck} campusShortName={campus.shortName} />;
}

async function ThisWeek() {
  await connection();
  const campus = getCampus();
  const now = requestNow();
  const events = await listEvents({ schoolSlug: campus.id, tab: "upcoming", limit: 6 });
  const compact = compactFlags(events);
  return (
    <>
      <AutoRefresh everyMs={5000} />
      {events.length === 0 ? (
        <EmptyState title="That's everything for now" body="New events show up here as soon as orgs post them." />
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 lg:grid-cols-3 xl:gap-8">
          {events.map((e, i) => <EventCard key={e.id} e={e} tz={campus.timeZone} now={now} compact={compact[i]} index={i} />)}
        </div>
      )}
      <div className="mt-10 flex justify-center">
        <ButtonLink href="/events" variant="secondary">See all events</ButtonLink>
      </div>
    </>
  );
}
