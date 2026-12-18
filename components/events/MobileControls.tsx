"use client";
// Phone controls for /events (MOBILE.md §4.2): title row with search + filter icon buttons,
// full-width sticky tabs, and one sideways-scrolling row of active filter chips.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { SegmentedControl, type Tab } from "@/components/ui/SegmentedControl";
import { activeFilters, eventsHref, type Filters, type TabId } from "./Toolbar";
import { FilterSheet } from "./FilterSheet";

export function MobileControls({ tab, heading, q, filters, categories }: {
  tab: TabId; heading: string; q: string; filters: Filters; categories: { id: string; label: string }[];
}) {
  const router = useRouter();
  const [searching, setSearching] = useState(q !== "");
  const [sheet, setSheet] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const active = tab === "school" ? [] : activeFilters(filters);
  const f = tab === "school" ? {} : filters;

  useEffect(() => () => clearTimeout(timer.current), []);

  // Filter as you type, debounced 200ms; replace (not push) so Back isn't full of keystrokes.
  const onType = (v: string) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => router.replace(eventsHref({ tab, q: v.trim(), ...f }), { scroll: false }), 200);
  };
  const cancel = () => {
    clearTimeout(timer.current);
    setSearching(false);
    if (q) router.replace(eventsHref({ tab, ...f }), { scroll: false });
  };

  const tabs: Tab[] = [
    { id: "upcoming", label: "Upcoming", href: eventsHref({ tab: "upcoming", q }) },
    { id: "past", label: "Past", href: eventsHref({ tab: "past", q }) },
    { id: "school", label: "At school", short: "School", href: eventsHref({ tab: "school", q }) },
  ];
  const iconBtn = "press relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink";

  return (
    <div className="md:hidden">
      <div className="flex h-14 items-center gap-2">
        {searching ? (
          <>
            <form role="search" className="relative flex-1" onSubmit={(e) => { e.preventDefault(); input.current?.blur(); }}>
              <Search size={16} strokeWidth={1.75} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
              <input
                ref={input}
                autoFocus
                type="search"
                defaultValue={q}
                maxLength={80}
                onChange={(e) => onType(e.target.value)}
                placeholder={tab === "school" ? "Search school dates" : "Search events"}
                aria-label="Search"
                className="h-11 w-full rounded-[var(--radius-field)] border border-line bg-sunken pl-10 pr-3 text-[16px] text-ink placeholder:text-placeholder"
              />
            </form>
            <button type="button" onClick={cancel} className="press h-11 px-2 text-[15px] font-semibold text-ink">Cancel</button>
          </>
        ) : (
          <>
            <h1 className="t-h1 min-w-0 flex-1 truncate">{heading}</h1>
            <button type="button" onClick={() => setSearching(true)} aria-label="Search" className={iconBtn}>
              <Search size={20} strokeWidth={1.75} aria-hidden />
            </button>
            {tab !== "school" && (
              <button type="button" onClick={() => setSheet(true)} aria-label={`Filters${active.length ? `, ${active.length} active` : ""}`} className={iconBtn}>
                <SlidersHorizontal size={20} strokeWidth={1.75} aria-hidden />
                {active.length > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-[12px] font-semibold text-ink">{active.length}</span>
                )}
              </button>
            )}
          </>
        )}
      </div>

      {/* Sticky tabs: pin to the top once the header hides (MOBILE.md §4.2) */}
      <div className="stick-under-header z-20 -mx-4 border-b border-line bg-page px-4 py-2">
        <SegmentedControl tabs={tabs} active={tab} full />
      </div>

      {active.length > 0 && (
        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {active.map((a) => (
            <Link
              key={a.key}
              href={eventsHref({ tab, q, ...filters, ...a.clear })}
              scroll={false}
              className="press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-ink pl-3 pr-2 text-[14px] font-medium text-page"
            >
              {a.label}
              <span className="flex h-6 w-6 items-center justify-center"><X size={14} aria-hidden /></span>
              <span className="sr-only">Remove filter</span>
            </Link>
          ))}
        </div>
      )}

      {sheet && tab !== "school" && (
        <FilterSheet tab={tab} q={q} filters={filters} categories={categories} onClose={() => setSheet(false)} />
      )}
    </div>
  );
}
