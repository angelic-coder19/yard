"use client";
// Phone hero: a hand of upcoming flyers you flick through (MOBILE.md §3).
// Drag tilts the top card; a fling sends it to the back; a short drag springs back; a tap opens the event.
// React state changes only when the order changes; every frame writes transforms through refs.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { SPRINGS, prefersReducedMotion, springTo, velocityTracker } from "@/lib/motion/spring";
import { CategoryIcon } from "./icons";
import { Flyer } from "@/components/events/Flyer";

export type DeckCard = {
  key: string; href: string; title: string; when: string | null; image: string | null;
  day: string; month: string; category: string; tile: number;
};

// Resting pose of each stack slot: [translateY px, scale, rotate deg, opacity]
const SLOT: [number, number, number, number][] = [[0, 1, 0, 1], [10, 0.95, -3, 1], [20, 0.9, 3, 1]];
const HIDDEN: [number, number, number, number] = [20, 0.9, 3, 0];
const pose = (slot: number) => SLOT[slot] ?? HIDDEN;
const TILES = ["bg-ink text-gold-tint", "bg-gold-tint text-ink", "bg-sunken text-ink"];

function CardFace({ c, priority }: { c: DeckCard; priority: boolean }) {
  return (
    <>
      {c.image ? (
        // resized by next/image for the phone (the originals are up to 3.5 MB)
        <Flyer src={c.image} alt="" sizes="(max-width: 767px) 80vw, 340px" priority={priority} className="pointer-events-none [-webkit-user-drag:none]" />
      ) : (
        <div className={`absolute inset-0 flex items-center justify-center ${TILES[c.tile % TILES.length]}`}>
          <CategoryIcon id={c.category} size={96} />
        </div>
      )}
      {c.image && (
        <div className="absolute left-3 top-3 flex min-w-12 flex-col items-center rounded-[var(--radius-badge)] bg-surface px-2 py-1.5 text-ink shadow-[var(--shadow-card)]">
          <span className="t-date-day tabular">{c.day}</span>
          {c.month && <span className="t-date-month mt-0.5 text-muted">{c.month}</span>}
        </div>
      )}
      <div className="absolute inset-x-0 bottom-0 h-[35%] bg-gradient-to-t from-ink/85 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-4 text-left">
        <p className="line-clamp-2 font-display text-[20px] font-bold leading-tight text-page">{c.title}</p>
        {c.when && <p className="t-meta tabular mt-1 text-page">{c.when}</p>}
      </div>
    </>
  );
}

export function FlyerDeck({ cards }: { cards: DeckCard[] }) {
  const router = useRouter();
  const [order, setOrder] = useState(() => cards.map((_, i) => i));
  const [reduced, setReduced] = useState(false);
  const els = useRef<(HTMLAnchorElement | null)[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const stops = useRef<(() => void)[]>([]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- media query only exists in the browser
  useEffect(() => { setReduced(prefersReducedMotion()); }, []);

  const write = (i: number, x: number, y: number, s: number, rot: number, o: number) => {
    const el = els.current[i];
    if (!el) return;
    el.style.transform = `translate(${x}px, ${y}px) scale(${s}) rotate(${rot}deg)`;
    el.style.opacity = String(o);
  };
  const rest = (ord: number[]) => ord.forEach((ci, slot) => {
    const [y, s, r, o] = pose(slot);
    write(ci, 0, y, s, r, o);
    if (els.current[ci]) els.current[ci]!.style.zIndex = String(100 - slot);
  });

  // paint the resting stack whenever the order changes
  // eslint-disable-next-line react-hooks/exhaustive-deps -- rest() only writes styles through refs
  useEffect(() => { if (!reduced) rest(order); }, [order, reduced]);

  // first-visit nudge: once per session, the top card springs ~28px left and back
  useEffect(() => {
    if (reduced || cards.length < 2) return;
    let seen = false;
    try { seen = sessionStorage.getItem("yard:deck-nudge") === "1"; sessionStorage.setItem("yard:deck-nudge", "1"); } catch { /* private mode */ }
    if (seen) return;
    const t = setTimeout(() => {
      const top = order[0];
      stops.current.push(springTo(0, 0, -800, SPRINGS.snappy, (x) => write(top, x, 0, 1, x * 0.05, 1)));
    }, 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, after the deck loads
  }, [reduced]);

  useEffect(() => () => stops.current.forEach((s) => s()), []);

  // ---- gesture ----
  // One gesture core, fed by two inputs: native touch events on phones (iOS Safari's most reliable
  // path: once a swipe is clearly horizontal we preventDefault() so the page doesn't scroll), and
  // pointer events for mouse/pen. A mostly-vertical move is left alone so the page scrolls.
  const g = useRef({ active: false, sx: 0, sy: 0, t0: 0, x: 0, dragging: false, decided: false, vt: velocityTracker() });

  const start = (x: number, y: number, t: number) => {
    if (busy.current || reduced) return;
    stops.current.forEach((s) => s()); stops.current = [];
    Object.assign(g.current, { active: true, sx: x, sy: y, t0: t, x: 0, dragging: false, decided: false });
    g.current.vt.reset(); g.current.vt.add(x, y);
  };

  /** Returns true while this is a horizontal drag (the caller then blocks scrolling). */
  const move = (x: number, y: number): boolean => {
    const st = g.current;
    if (!st.active) return false;
    const dx = x - st.sx, dy = y - st.sy;
    st.vt.add(x, y);
    if (!st.decided) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return false;
      st.decided = true;
      if (Math.abs(dx) <= Math.abs(dy)) { st.active = false; return false; } // vertical: a page scroll
      st.dragging = true;
    }
    if (!st.dragging) return false;
    st.x = dx;
    const w = box.current?.clientWidth ?? 300;
    write(order[0], dx, dy * 0.2, 1, Math.max(-12, Math.min(12, dx * 0.05)), 1);
    // the next card eases forward as the top one moves away
    const p = Math.min(1, Math.abs(dx) / w);
    if (order[1] !== undefined) write(order[1], 0, 10 * (1 - p), 0.95 + 0.05 * p, -3 * (1 - p), 1);
    return true;
  };

  const end = (t: number, cancelled: boolean) => {
    const st = g.current;
    if (!st.active) return;
    st.active = false;
    const w = box.current?.clientWidth ?? 300;
    if (!st.dragging) {
      // tap: under 8px and 250ms opens the event (a cancelled gesture is never a tap)
      if (!cancelled && !st.decided && t - st.t0 < 250) router.push(cards[order[0]].href);
      return;
    }
    const { vx } = st.vt.get();
    if (Math.abs(st.x) > 0.35 * w || Math.abs(vx) > 800) fling(Math.sign(st.x || vx), Math.max(Math.abs(vx), 1200));
    else springBack();
  };

  // mouse / pen
  const onDown = (e: React.PointerEvent) => { if (e.pointerType !== "touch") start(e.clientX, e.clientY, e.timeStamp); };
  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType === "touch") return;
    if (move(e.clientX, e.clientY) && !e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onUp = (e: React.PointerEvent) => { if (e.pointerType !== "touch") end(e.timeStamp, e.type === "pointercancel"); };

  const springBack = () => {
    const top = order[0], from = g.current.x;
    stops.current.push(springTo(from, 0, 0, SPRINGS.snappy, (x) => {
      write(top, x, 0, 1, Math.max(-12, Math.min(12, x * 0.05)), 1);
      const p = Math.min(1, Math.abs(x) / (box.current?.clientWidth ?? 300));
      if (order[1] !== undefined) write(order[1], 0, 10 * (1 - p), 0.95 + 0.05 * p, -3 * (1 - p), 1);
    }));
  };

  const fling = (dir: number, speed: number) => {
    busy.current = true;
    const top = order[0];
    const w = box.current?.clientWidth ?? 300;
    let x = g.current.x, last = -1;
    const fly = (now: number) => {
      const dt = last < 0 ? 1 / 60 : Math.min((now - last) / 1000, 1 / 30); last = now;
      x += dir * speed * dt;
      write(top, x, 0, 1, Math.max(-20, Math.min(20, x * 0.05)), 1);
      if (Math.abs(x) < w * 1.6) { requestAnimationFrame(fly); return; }
      // re-enter at the back of the stack, faded in; the rest spring to their new slots
      const next = [...order.slice(1), top];
      restack(order, next);
    };
    requestAnimationFrame(fly);
  };

  const restack = (prev: number[], next: number[]) => {
    const flown = prev[0];
    const from = new Map(prev.map((ci, slot) => [ci, slot === 0 ? HIDDEN : pose(slot)]));
    next.forEach((ci, slot) => { if (els.current[ci]) els.current[ci]!.style.zIndex = String(100 - slot); });
    stops.current.push(springTo(0, 1, 0, SPRINGS.gentle, (k) => {
      next.forEach((ci, slot) => {
        const a = from.get(ci)!, b = pose(slot);
        const op = ci === flown ? Math.min(1, k * 1.5) * b[3] : a[3] + (b[3] - a[3]) * k;
        write(ci, 0, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, op);
      });
    }, () => { busy.current = false; setOrder(next); }, 0.001));
  };

  const step = (dir: 1 | -1) => {
    if (busy.current) return;
    if (reduced) { setOrder((o) => (dir === 1 ? [...o.slice(1), o[0]] : [o[o.length - 1], ...o.slice(0, -1)])); return; }
    if (dir === 1) { g.current.x = 0; fling(-1, 1600); }
    else { const next = [order[order.length - 1], ...order.slice(0, -1)]; setOrder(next); }
  };

  // touch: attached natively so touchmove can be non-passive (React's touch listeners are passive)
  const handlers = useRef({ start, move, end });
  useEffect(() => { handlers.current = { start, move, end }; });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ts = (e: TouchEvent) => { if (e.touches.length === 1) handlers.current.start(e.touches[0].clientX, e.touches[0].clientY, e.timeStamp); };
    const tm = (e: TouchEvent) => { if (handlers.current.move(e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault(); };
    const te = (e: TouchEvent) => handlers.current.end(e.timeStamp, false);
    const tc = (e: TouchEvent) => handlers.current.end(e.timeStamp, true);
    el.addEventListener("touchstart", ts, { passive: true });
    el.addEventListener("touchmove", tm, { passive: false });
    el.addEventListener("touchend", te);
    el.addEventListener("touchcancel", tc);
    return () => {
      el.removeEventListener("touchstart", ts);
      el.removeEventListener("touchmove", tm);
      el.removeEventListener("touchend", te);
      el.removeEventListener("touchcancel", tc);
    };
  }, [reduced]);

  if (cards.length === 0) return null;
  const active = order[0];

  // Reduced motion: a plain horizontal scroll-snap row, no physics (MOBILE.md §3.3)
  if (reduced) {
    return (
      <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-[10%] pb-2" aria-label="Upcoming events">
        {cards.map((c, i) => (
          <li key={c.key} className="w-[80%] max-w-[340px] shrink-0 snap-center">
            <Link href={c.href} className="relative block aspect-[4/5] overflow-hidden rounded-[var(--radius-card)] shadow-[var(--shadow-lift)]">
              <CardFace c={c} priority={i === 0} />
            </Link>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div>
      <div
        ref={box}
        className="relative isolate mx-auto aspect-[4/5] w-[80%] max-w-[340px] select-none [touch-action:pan-y] [-webkit-touch-callout:none] [-webkit-user-select:none]"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <ul aria-label="Upcoming events" className="contents">
          {cards.map((c, i) => {
            const slot = order.indexOf(i);
            const [y, s, r, o] = pose(slot);
            return (
              <li key={c.key} className="contents">
                <Link
                  ref={(el) => { els.current[i] = el; }}
                  href={c.href}
                  draggable={false}
                  tabIndex={slot === 0 ? 0 : -1}
                  aria-hidden={slot !== 0}
                  onClick={(e) => { if (e.detail > 0) e.preventDefault(); }} // pointer taps are handled above; keyboard Enter still works
                  style={{ transform: `translate(0px, ${y}px) scale(${s}) rotate(${r}deg)`, opacity: o, zIndex: 100 - slot }}
                  className="absolute inset-0 block overflow-hidden rounded-[var(--radius-card)] bg-ink shadow-[var(--shadow-lift)] will-change-transform [-webkit-user-drag:none] [touch-action:pan-y]"
                >
                  <CardFace c={c} priority={i === 0} />
                </Link>
              </li>
            );
          })}
        </ul>
        {/* keyboard: previous / next, visually hidden until focused */}
        <button type="button" onClick={() => step(-1)} className="sr-only z-[200] focus:not-sr-only focus:absolute focus:left-[-28px] focus:top-1/2 focus:flex focus:h-11 focus:w-11 focus:-translate-y-1/2 focus:items-center focus:justify-center focus:rounded-full focus:bg-surface focus:shadow-[var(--shadow-card)]">
          <ChevronLeft size={20} aria-hidden /><span className="sr-only">Previous event</span>
        </button>
        <button type="button" onClick={() => step(1)} className="sr-only z-[200] focus:not-sr-only focus:absolute focus:right-[-28px] focus:top-1/2 focus:flex focus:h-11 focus:w-11 focus:-translate-y-1/2 focus:items-center focus:justify-center focus:rounded-full focus:bg-surface focus:shadow-[var(--shadow-card)]">
          <ChevronRight size={20} aria-hidden /><span className="sr-only">Next event</span>
        </button>
      </div>
      <div className="mt-8 flex items-center justify-center gap-1.5" aria-hidden>
        {cards.slice(0, 8).map((c, i) => (
          <span key={c.key} className={`h-1.5 rounded-full transition-all duration-200 ${i === active ? "w-4 bg-gold" : "w-1.5 bg-line-strong/60"}`} />
        ))}
      </div>
    </div>
  );
}
