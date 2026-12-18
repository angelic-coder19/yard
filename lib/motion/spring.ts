// Shared spring + gesture helpers (MOBILE.md §8). Mass 1; units are px (or degrees, or scale).
export type SpringPreset = { k: number; c: number };
export const SPRINGS = {
  snappy: { k: 400, c: 34 }, // spring-backs, button press
  gentle: { k: 170, c: 22 }, // sheets, deck re-stacking
  bouncy: { k: 500, c: 22 }, // the RSVP check pop only
} satisfies Record<string, SpringPreset>;

/** Animates a value toward `to`. Calls onUpdate each frame. Returns a stop function. */
export function springTo(
  from: number, to: number, velocity: number, p: SpringPreset,
  onUpdate: (x: number) => void, onRest?: () => void, eps = 0.5, // use 0.001 for scale or opacity
) {
  let x = from, v = velocity, last = performance.now(), raf = 0;
  const step = (now: number) => {
    const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
    v += (-p.k * (x - to) - p.c * v) * dt;
    x += v * dt;
    onUpdate(x);
    if (Math.abs(v) < eps && Math.abs(x - to) < eps) { onUpdate(to); onRest?.(); return; }
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}

/** Tracks pointer velocity (px/s) from the last 80ms of samples. */
export function velocityTracker() {
  const pts: { t: number; x: number; y: number }[] = [];
  return {
    add(x: number, y: number, t = performance.now()) {
      pts.push({ t, x, y });
      while (pts.length && t - pts[0].t > 80) pts.shift();
    },
    get() {
      if (pts.length < 2) return { vx: 0, vy: 0 };
      const a = pts[0], b = pts[pts.length - 1], dt = (b.t - a.t) / 1000 || 1;
      return { vx: (b.x - a.x) / dt, vy: (b.y - a.y) / dt };
    },
    reset() { pts.length = 0; },
  };
}

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Push a history entry for an overlay so the Back button closes it (MOBILE.md §6, §7). */
export function overlayHistory(tag: string, onBack: () => void) {
  const url = new URL(window.location.href);
  url.hash = tag;
  window.history.pushState(window.history.state, "", url);
  let active = true;
  const onPop = () => { if (active) { active = false; onBack(); } };
  window.addEventListener("popstate", onPop);
  return {
    /** Forget the entry without going back (the caller will replace it with a navigation). */
    detach() { window.removeEventListener("popstate", onPop); active = false; },
    /** Call when closing by any other means (button, Esc, swipe): pops our entry. */
    close() {
      window.removeEventListener("popstate", onPop);
      if (active) { active = false; if (window.location.hash === "#" + tag) window.history.back(); }
    },
  };
}
