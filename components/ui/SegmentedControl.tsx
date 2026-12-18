"use client";
// Tabs in the URL (?tab=...), tablist semantics, arrow-key navigation (DESIGN.md §8.5).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef } from "react";

export type Tab = { id: string; label: string; short?: string; href: string };

export function SegmentedControl({ tabs, active, full = false }: { tabs: Tab[]; active: string; full?: boolean }) {
  const router = useRouter();
  const refs = useRef<(HTMLAnchorElement | null)[]>([]);
  const onKey = (e: React.KeyboardEvent, i: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const n = (i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    refs.current[n]?.focus();
    router.push(tabs[n].href, { scroll: false });
  };
  return (
    <div role="tablist" aria-label="Event views" className={`${full ? "flex w-full" : "inline-flex"} rounded-full border border-line bg-sunken p-1`}>
      {tabs.map((t, i) => {
        const on = t.id === active;
        return (
          <Link
            key={t.id}
            ref={(el) => { refs.current[i] = el; }}
            href={t.href}
            scroll={false}
            role="tab"
            aria-selected={on}
            tabIndex={on ? 0 : -1}
            onKeyDown={(e) => onKey(e, i)}
            className={`press inline-flex items-center justify-center rounded-full text-[15px] font-medium transition-colors duration-200 ease-[var(--ease)] ${full ? "h-9 flex-1 px-2" : "h-10 px-4"} ${on ? "bg-ink text-page" : "text-muted hover:text-ink"}`}
          >
            {t.short ? (
              full
                ? (<><span className="max-[359px]:hidden">{t.label}</span><span className="min-[360px]:hidden">{t.short}</span></>)
                : (<><span className="max-[399px]:hidden">{t.label}</span><span className="min-[400px]:hidden">{t.short}</span></>)
            ) : t.label}
          </Link>
        );
      })}
    </div>
  );
}
