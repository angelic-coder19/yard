// Desktop search + filters + tabs (DESIGN.md §8.4). Plain GET form: works without JS, state lives in the URL.
// Phones use MobileControls instead (MOBILE.md §4.2).
import Link from "next/link";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { SegmentedControl, type Tab } from "@/components/ui/SegmentedControl";
import { CATEGORIES } from "@/config/categories";

export type TabId = "upcoming" | "past" | "school";

export type Filters = { category?: string; when?: string; free?: boolean };

export function eventsHref(p: { tab?: TabId; q?: string } & Filters) {
  const sp = new URLSearchParams();
  if (p.tab && p.tab !== "upcoming") sp.set("tab", p.tab);
  if (p.q) sp.set("q", p.q);
  if (p.category) sp.set("category", p.category);
  if (p.when) sp.set("when", p.when);
  if (p.free) sp.set("free", "1");
  const s = sp.toString();
  return `/events${s ? `?${s}` : ""}`;
}

export const WHEN_OPTIONS = [
  { id: "today", label: "Today" }, { id: "week", label: "This week" }, { id: "weekend", label: "This weekend" },
] as const;

export function Toolbar({ tab, q, category, when, free, categoriesInUse }: {
  tab: TabId; q: string; category: string; when: string; free: boolean; categoriesInUse: string[];
}) {
  const f: Filters = { category: category || undefined, when: when || undefined, free };
  const chip = (on: boolean) => `inline-flex h-9 items-center rounded-full border px-3 text-[14px] font-medium ${on ? "border-ink bg-ink text-page" : "border-line bg-surface text-ink hover:bg-sunken"}`;
  const tabs: Tab[] = [
    { id: "upcoming", label: "Upcoming", href: eventsHref({ tab: "upcoming", q }) },
    { id: "past", label: "Past", href: eventsHref({ tab: "past", q }) },
    { id: "school", label: "At your school", short: "School", href: eventsHref({ tab: "school", q }) },
  ];
  const cats = CATEGORIES.filter((c) => categoriesInUse.includes(c.id));
  return (
    <div className="mt-8 hidden flex-col gap-4 md:flex">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <form action="/events" className="relative w-full md:w-[360px]" role="search">
          {tab !== "upcoming" && <input type="hidden" name="tab" value={tab} />}
          {category && <input type="hidden" name="category" value={category} />}
          {when && <input type="hidden" name="when" value={when} />}
          {free && <input type="hidden" name="free" value="1" />}
          <Search size={16} strokeWidth={1.75} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            name="q"
            defaultValue={q}
            maxLength={80}
            placeholder={tab === "school" ? "Search school dates" : "Search events"}
            aria-label="Search"
            className="h-12 w-full rounded-[var(--radius-field)] border border-line bg-sunken pl-10 pr-4 text-[16px] text-ink placeholder:text-placeholder"
          />
        </form>
        <div className="flex flex-wrap items-center gap-3">
          {tab !== "school" && cats.length > 0 && (
            <details className="group relative">
              <summary className="inline-flex h-11 cursor-pointer list-none items-center gap-2 rounded-full border border-line bg-surface px-5 text-[15px] font-semibold text-ink hover:bg-sunken">
                <SlidersHorizontal size={18} strokeWidth={1.75} aria-hidden /> Filters
              </summary>
              <div className="absolute right-0 z-20 mt-2 w-80 rounded-[14px] border border-line bg-surface p-4 shadow-[var(--shadow-lift)]">
                <p className="t-label text-muted">Category</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {cats.map((c) => (
                    <Link key={c.id} href={eventsHref({ tab, q, ...f, category: category === c.id ? undefined : c.id })} className={chip(category === c.id)}>
                      {c.label}
                    </Link>
                  ))}
                </div>
                {tab === "upcoming" && (
                  <>
                    <p className="t-label mt-4 text-muted">When</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {WHEN_OPTIONS.map((w) => (
                        <Link key={w.id} href={eventsHref({ tab, q, ...f, when: when === w.id ? undefined : w.id })} className={chip(when === w.id)}>
                          {w.label}
                        </Link>
                      ))}
                    </div>
                  </>
                )}
                <div className="mt-4">
                  <Link href={eventsHref({ tab, q, ...f, free: !free })} className={chip(free)} aria-pressed={free}>Free only</Link>
                </div>
              </div>
            </details>
          )}
          <SegmentedControl tabs={tabs} active={tab} />
        </div>
      </div>
      {tab !== "school" && activeFilters(f).length > 0 && (
        <div className="flex flex-wrap gap-2">
          {activeFilters(f).map((a) => (
            <Link key={a.key} href={eventsHref({ tab, q, ...f, ...a.clear })} className="inline-flex h-9 items-center gap-2 rounded-full bg-ink px-3 text-[14px] font-medium text-page">
              {a.label} <X size={14} aria-hidden /> <span className="sr-only">Remove filter</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

// The chips shown for active filters, each with the change that removes it.
export function activeFilters(f: Filters): { key: string; label: string; clear: Filters }[] {
  const out: { key: string; label: string; clear: Filters }[] = [];
  if (f.category) out.push({ key: "c", label: CATEGORIES.find((c) => c.id === f.category)?.label ?? f.category, clear: { category: undefined } });
  if (f.when) out.push({ key: "w", label: WHEN_OPTIONS.find((w) => w.id === f.when)?.label ?? f.when, clear: { when: undefined } });
  if (f.free) out.push({ key: "f", label: "Free", clear: { free: false } });
  return out;
}
