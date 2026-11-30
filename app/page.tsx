import { Suspense } from "react";
import { connection } from "next/server";
import { AutoRefresh } from "@/components/AutoRefresh";
import { EventCard } from "@/components/EventCard";
import { recentPast, upcomingFeed } from "@/lib/events";

const SCHOOL = { slug: "uapb", name: "UAPB", timezone: "America/Chicago" };

async function Feed() {
  await connection(); // read fresh on every request
  const [upcoming, past] = await Promise.all([upcomingFeed(SCHOOL.slug, 30), recentPast(SCHOOL.slug, 30)]);
  return (
    <>
      <Section title="Coming up" empty="Nothing scheduled yet. Post an event in your GroupMe and tag @yard!">
        {upcoming.map((e) => (
          <EventCard key={e.id} e={e} tz={SCHOOL.timezone} isNew={e.is_new} />
        ))}
      </Section>
      <Section title="Recently on the Yard" empty="">
        {past.map((e) => (
          <EventCard key={e.id} e={e} tz={SCHOOL.timezone} isNew={false} />
        ))}
      </Section>
    </>
  );
}

function Section({ title, empty, children }: { title: string; empty: string; children: React.ReactNode[] }) {
  if (children.length === 0 && !empty) return null;
  return (
    <section className="mt-10">
      <h2 className="mb-4 font-display text-2xl font-bold">{title}</h2>
      {children.length ? (
        <div className="grid gap-4 md:grid-cols-2">{children}</div>
      ) : (
        <p className="rounded-2xl border-2 border-dashed border-navy/20 p-6 text-navy/60">{empty}</p>
      )}
    </section>
  );
}

export default function Home() {
  return (
    <div className="mx-auto w-full max-w-5xl px-5 pb-16">
      <AutoRefresh />
      <header className="flex items-center justify-between py-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-horizontal.png" alt="Yard" className="hidden h-14 md:block" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-mobile.png" alt="Yard" className="h-11 md:hidden" />
        <span className="rounded-full bg-navy px-4 py-1.5 font-display text-sm font-semibold text-cream">
          {SCHOOL.name} · Pine Bluff
        </span>
      </header>

      <div className="rounded-3xl bg-navy p-6 text-cream sm:p-8">
        <h1 className="font-display text-3xl font-bold sm:text-4xl">
          Every <span className="text-gold">{SCHOOL.name}</span> event, in one feed.
        </h1>
        <p className="mt-2 max-w-2xl text-cream/80">
          Yard lives in your org&apos;s group chat. Post your flyer like you always do, then type{" "}
          <span className="rounded bg-gold px-1.5 font-bold text-navy">@yard</span>. It lands here for every
          student, even the ones not in your chat.
        </p>
        <ol className="mt-5 grid gap-2 text-sm sm:grid-cols-3">
          {["Post the flyer in GroupMe", "Type @yard", "Yard adds it & confirms in the chat"].map((s, i) => (
            <li key={s} className="flex items-center gap-2 rounded-xl bg-cream/10 px-3 py-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold font-bold text-navy">
                {i + 1}
              </span>
              {s}
            </li>
          ))}
        </ol>
      </div>

      <Suspense fallback={<p className="mt-10 text-navy/60">Loading the Yard…</p>}>
        <Feed />
      </Suspense>
    </div>
  );
}
