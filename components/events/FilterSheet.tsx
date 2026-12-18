"use client";
// Filter bottom sheet (MOBILE.md §6). Snaps to 55% and 92% of the screen; drag or flick down to close.
// Focus stays inside; Escape and the Back button close it.
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { SPRINGS, overlayHistory, prefersReducedMotion, springTo, velocityTracker } from "@/lib/motion/spring";
import { countAction } from "@/app/events/actions";
import { WHEN_OPTIONS, eventsHref, type Filters } from "./Toolbar";

const vh = () => window.innerHeight;
const sheetH = () => 0.92 * vh();
const snaps = () => [0, sheetH() - 0.55 * vh()]; // offsets for 92% open and 55% open

export function FilterSheet({ tab, q, filters, categories, onClose }: {
  tab: "upcoming" | "past"; q: string; filters: Filters; categories: { id: string; label: string }[]; onClose: () => void;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Filters>(filters);
  const [count, setCount] = useState<number | null>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const footer = useRef<HTMLDivElement>(null);
  const y = useRef(0); // px pushed down from fully open (92%)
  const hist = useRef<ReturnType<typeof overlayHistory> | null>(null);
  const done = useRef(false);

  const paint = useCallback(() => {
    if (sheet.current) sheet.current.style.transform = `translateY(${y.current}px)`;
    // keep the footer on screen at any snap: it moves up by however far the sheet is pushed down
    if (footer.current) footer.current.style.transform = `translateY(${-Math.max(0, y.current)}px)`;
    if (scrim.current) scrim.current.style.opacity = String(Math.max(0, 1 - y.current / sheetH()));
  }, []);

  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    hist.current?.close();
    document.documentElement.style.overflow = "";
    onClose();
  }, [onClose]);

  const close = useCallback((v = 0) => {
    if (prefersReducedMotion()) { finish(); return; }
    springTo(y.current, sheetH(), Math.max(v, 0), SPRINGS.gentle, (n) => { y.current = n; paint(); }, finish, 4);
  }, [finish, paint]);

  // open: start off-screen, spring up to the 55% snap
  useEffect(() => {
    document.documentElement.style.overflow = "hidden";
    y.current = sheetH(); paint();
    const target = snaps()[1];
    let stop = () => {};
    if (prefersReducedMotion()) { y.current = target; paint(); }
    else stop = springTo(y.current, target, 0, SPRINGS.gentle, (n) => { y.current = n; paint(); });
    sheet.current?.querySelector<HTMLElement>("button, a")?.focus();
    hist.current = overlayHistory("filters", () => { hist.current = null; close(); });
    return () => { stop(); document.documentElement.style.overflow = ""; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on open
  }, []);

  // live result count, debounced
  useEffect(() => {
    let live = true;
    const t = setTimeout(async () => {
      const n = await countAction({ tab, q: q || undefined, ...draft, category: draft.category || undefined, when: draft.when || undefined });
      if (live) setCount(n);
    }, 150);
    return () => { live = false; clearTimeout(t); };
  }, [draft, q, tab]);

  // keyboard: Escape closes; Tab cycles inside the sheet
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    if (e.key !== "Tab" || !sheet.current) return;
    const els = [...sheet.current.querySelectorAll<HTMLElement>("button, a, input")].filter((el) => !el.hasAttribute("disabled"));
    const first = els[0], last = els[els.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  // drag (handle + header): 1:1 with the finger, then snap with the gentle spring
  const drag = useRef({ id: -1, startY: 0, startOff: 0, vt: velocityTracker() });
  const onDown = (e: React.PointerEvent) => {
    if (prefersReducedMotion()) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { ...drag.current, id: e.pointerId, startY: e.clientY, startOff: y.current };
    drag.current.vt.reset(); drag.current.vt.add(0, e.clientY);
  };
  const onMove = (e: React.PointerEvent) => {
    if (e.pointerId !== drag.current.id) return;
    drag.current.vt.add(0, e.clientY);
    y.current = Math.max(0, drag.current.startOff + e.clientY - drag.current.startY);
    paint();
  };
  const onUp = (e: React.PointerEvent) => {
    if (e.pointerId !== drag.current.id) return;
    drag.current.id = -1;
    const { vy } = drag.current.vt.get();
    const visible = sheetH() - y.current;
    if (vy > 700 || visible < 0.25 * vh()) { close(vy); return; }
    const target = snaps().reduce((a, b) => (Math.abs(b - y.current) < Math.abs(a - y.current) ? b : a));
    springTo(y.current, target, vy, SPRINGS.gentle, (n) => { y.current = n; paint(); });
  };

  const apply = () => {
    done.current = true;
    hist.current?.detach(); // the #filters entry is replaced by the filtered URL, so Back returns to the list before
    document.documentElement.style.overflow = "";
    onClose();
    router.replace(eventsHref({ tab, q, ...draft }), { scroll: false });
  };

  const chip = (on: boolean) =>
    `press inline-flex h-11 items-center rounded-full border px-4 text-[15px] font-medium ${on ? "border-ink bg-ink text-page" : "border-line bg-surface text-ink"}`;

  return createPortal(
    <div className="fixed inset-0 z-[65]" onKeyDown={onKey}>
      <div ref={scrim} className="absolute inset-0 bg-ink/40" onClick={() => close()} />
      <div
        ref={sheet}
        role="dialog"
        aria-modal="true"
        aria-labelledby="filters-title"
        style={{ height: "92svh", transform: "translateY(100%)" }}
        className="absolute inset-x-0 bottom-0 flex flex-col rounded-t-[24px] bg-surface shadow-[var(--shadow-lift)] will-change-transform"
      >
        <div className="touch-none px-4 pb-2 pt-2" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <div className="mx-auto h-1 w-9 rounded-full bg-line-strong" aria-hidden />
          <h2 id="filters-title" className="t-h2 mt-3">Filters</h2>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pb-28">
          <p className="t-label mt-2 text-muted">Category</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {categories.map((c) => (
              <button key={c.id} type="button" aria-pressed={draft.category === c.id} className={chip(draft.category === c.id)}
                onClick={() => setDraft((d) => ({ ...d, category: d.category === c.id ? undefined : c.id }))}>
                {c.label}
              </button>
            ))}
          </div>

          {tab === "upcoming" && (
            <>
              <p className="t-label mt-6 text-muted">When</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {[...WHEN_OPTIONS, { id: "", label: "Any time" }].map((w) => (
                  <button key={w.id || "any"} type="button" aria-pressed={(draft.when ?? "") === w.id} className={chip((draft.when ?? "") === w.id)}
                    onClick={() => setDraft((d) => ({ ...d, when: w.id || undefined }))}>
                    {w.label}
                  </button>
                ))}
              </div>
            </>
          )}

          <label className="mt-6 flex min-h-11 items-center justify-between gap-4">
            <span className="text-[16px] font-medium text-ink">Free only</span>
            <input
              type="checkbox"
              role="switch"
              checked={!!draft.free}
              onChange={(e) => setDraft((d) => ({ ...d, free: e.target.checked }))}
              className="peer sr-only"
            />
            <span aria-hidden className="relative h-7 w-12 rounded-full bg-sunken ring-1 ring-line transition-colors peer-checked:bg-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold after:absolute after:left-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-surface after:shadow after:transition-transform peer-checked:after:translate-x-5" />
          </label>
        </div>

        <div ref={footer} className="safe-bottom absolute inset-x-0 bottom-0 flex items-center gap-3 border-t border-line bg-surface px-4 pt-3 will-change-transform">
          <button type="button" onClick={() => setDraft({})} className="press h-[52px] px-3 text-[16px] font-semibold text-ink underline-offset-4 hover:underline">
            Reset
          </button>
          <button type="button" onClick={apply} className="press flex h-[52px] flex-1 items-center justify-center rounded-full bg-ink text-[16px] font-semibold text-page shadow-[var(--shadow-cta)]">
            {count === null ? "Show events" : `Show ${count} ${count === 1 ? "event" : "events"}`}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
