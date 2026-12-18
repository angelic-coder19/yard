"use client";
// Full-screen flyer viewer (MOBILE.md §7): the whole flyer, never cropped.
// Swipe down to close, double-tap to zoom (drag pans while zoomed), Esc and Back close it.
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Expand, Share2, X } from "lucide-react";
import { SPRINGS, overlayHistory, prefersReducedMotion, springTo, velocityTracker } from "@/lib/motion/spring";
import { toast } from "@/components/ui/Toast";
import { RsvpButton } from "./RsvpButton";

export type ViewerEvent = { id: string; title: string; when: string; image: string; upcoming: boolean; count: number };

export async function shareEvent(title: string, id: string) {
  const url = `${window.location.origin}/events/${id}`;
  try {
    if (navigator.share) { await navigator.share({ title, url }); return; }
    await navigator.clipboard.writeText(url);
    toast("Link copied");
  } catch { /* user cancelled the share sheet */ }
}

/**
 * The flyer area of a card / detail page. On phones the whole flyer opens the viewer;
 * everywhere, the expand button does. `cover` = the invisible tap layer (phones only unless always).
 */
export function FlyerExpand({ ev, cover = "phone", buttonClass = "" }: {
  ev: ViewerEvent; cover?: "phone" | "always" | "none"; buttonClass?: string;
}) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const show = (e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation(); setOpen(true); };
  return (
    <>
      {cover !== "none" && (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          onClick={show}
          className={`absolute inset-0 z-10 cursor-zoom-in ${cover === "phone" ? "md:pointer-events-none" : ""}`}
        />
      )}
      <button
        ref={opener}
        type="button"
        onClick={show}
        aria-label={`View the full ${ev.title} flyer`}
        className={`press absolute bottom-3 right-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-surface/90 text-ink shadow-[var(--shadow-card)] hover:bg-surface ${buttonClass}`}
      >
        <Expand size={18} strokeWidth={1.75} aria-hidden />
      </button>
      {open && <Viewer ev={ev} onClose={() => { setOpen(false); opener.current?.focus(); }} />}
    </>
  );
}

function Viewer({ ev, onClose }: { ev: ViewerEvent; onClose: () => void }) {
  const bg = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const closing = useRef(false);
  const hist = useRef<ReturnType<typeof overlayHistory> | null>(null);
  const reduced = useRef(false);
  // transform state, written straight to the DOM (never React state per frame)
  const t = useRef({ x: 0, y: 0, s: 1 });

  const paint = useCallback(() => {
    const { x, y, s } = t.current;
    if (img.current) img.current.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
    if (bg.current) bg.current.style.opacity = String(t.current.s === 1 ? Math.max(0, 1 - Math.max(0, y) / 400) : 1);
  }, []);

  const finish = useCallback(() => {
    hist.current?.close();
    document.documentElement.style.overflow = "";
    onClose();
  }, [onClose]);

  const close = useCallback((velocity = 0) => {
    if (closing.current) return;
    closing.current = true;
    if (reduced.current || !img.current) {
      if (img.current?.parentElement) img.current.parentElement.style.opacity = "0";
      setTimeout(finish, 150);
      return;
    }
    // slide the flyer out downward, fading the background
    springTo(t.current.y, window.innerHeight, Math.max(velocity, 1200), SPRINGS.snappy, (y) => { t.current.y = y; paint(); }, finish, 20);
  }, [finish, paint]);

  useEffect(() => {
    reduced.current = prefersReducedMotion();
    document.documentElement.style.overflow = "hidden";
    closeBtn.current?.focus();
    hist.current = overlayHistory("flyer", () => { hist.current = null; close(); });
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); document.documentElement.style.overflow = ""; };
  }, [close]);

  // ---- gestures ----
  const g = useRef({ id: -1, sx: 0, sy: 0, ox: 0, oy: 0, moved: false, lastTap: 0, lastX: 0, lastY: 0, vt: velocityTracker() });

  const onDown = (e: React.PointerEvent) => {
    if (reduced.current && t.current.s === 1) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    Object.assign(g.current, { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: t.current.x, oy: t.current.y, moved: false });
    g.current.vt.reset(); g.current.vt.add(e.clientX, e.clientY);
  };
  const onMove = (e: React.PointerEvent) => {
    if (e.pointerId !== g.current.id) return;
    const dx = e.clientX - g.current.sx, dy = e.clientY - g.current.sy;
    if (Math.abs(dx) + Math.abs(dy) > 8) g.current.moved = true;
    g.current.vt.add(e.clientX, e.clientY);
    if (t.current.s > 1) { // zoomed: pan
      t.current.x = g.current.ox + dx; t.current.y = g.current.oy + dy;
    } else if (!reduced.current) { // swipe down to dismiss; dragging up meets resistance
      t.current.y = dy > 0 ? dy : dy * 0.3;
      t.current.x = 0;
      t.current.s = 1 - Math.max(0, dy) / 2000;
    }
    paint();
  };
  const onUp = (e: React.PointerEvent) => {
    if (e.pointerId !== g.current.id) return;
    g.current.id = -1;
    const now = e.timeStamp;
    if (!g.current.moved) { // tap: maybe a double tap
      const dbl = now - g.current.lastTap < 300 && Math.hypot(e.clientX - g.current.lastX, e.clientY - g.current.lastY) < 30;
      g.current.lastTap = dbl ? 0 : now; g.current.lastX = e.clientX; g.current.lastY = e.clientY;
      if (dbl) toggleZoom(e.clientX, e.clientY);
      return;
    }
    if (t.current.s > 1) return; // panning ends where it is
    const { vy } = g.current.vt.get();
    if (t.current.y > 120 || vy > 700) { close(vy); return; }
    const from = { y: t.current.y, s: t.current.s };
    springTo(1, 0, 0, SPRINGS.snappy, (k) => { t.current.y = from.y * k; t.current.s = 1 - (1 - from.s) * k; paint(); }, undefined, 0.001);
  };
  const toggleZoom = (cx: number, cy: number) => {
    const target = t.current.s > 1 ? { x: 0, y: 0, s: 1 } : (() => {
      const s = 2.5, mx = window.innerWidth / 2, my = window.innerHeight / 2;
      return { x: (mx - cx) * (s - 1), y: (my - cy) * (s - 1), s }; // keep the tapped point under the finger
    })();
    const from = { ...t.current };
    if (reduced.current) { t.current = target; paint(); return; }
    springTo(0, 1, 0, SPRINGS.snappy, (k) => {
      t.current = { x: from.x + (target.x - from.x) * k, y: from.y + (target.y - from.y) * k, s: from.s + (target.s - from.s) * k };
      paint();
    }, undefined, 0.001);
  };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`${ev.title} flyer`} className="fade-in fixed inset-0 z-[70] text-page">
      <div ref={bg} className="absolute inset-0 bg-ink/[.96]" />
      <div
        className="absolute inset-0 flex touch-none select-none items-center justify-center px-2 pb-28 pt-16 transition-opacity duration-150"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <div ref={img} className="relative h-full w-full will-change-transform">
          {/* eslint-disable-next-line @next/next/no-img-element -- full original, never cropped */}
          <img src={ev.image} alt={`${ev.title} flyer`} draggable={false} className="h-full w-full object-contain" />
        </div>
      </div>

      <div className="absolute inset-x-0 top-0 flex items-center justify-between px-3 pt-[calc(8px+env(safe-area-inset-top))]">
        <button ref={closeBtn} type="button" onClick={() => close()} aria-label="Close flyer" className="press flex h-11 w-11 items-center justify-center rounded-full hover:bg-ink-2">
          <X size={24} strokeWidth={1.75} aria-hidden />
        </button>
        <button type="button" onClick={() => shareEvent(ev.title, ev.id)} aria-label="Share event" className="press flex h-11 w-11 items-center justify-center rounded-full hover:bg-ink-2">
          <Share2 size={20} strokeWidth={1.75} aria-hidden />
        </button>
      </div>

      <div className="safe-bottom absolute inset-x-0 bottom-0 flex items-center justify-between gap-4 bg-gradient-to-t from-ink to-transparent px-4 pt-8">
        <div className="min-w-0">
          <p className="truncate font-display text-[18px] font-bold leading-tight">{ev.title}</p>
          <p className="t-meta tabular mt-0.5 text-line-strong">{ev.when}</p>
        </div>
        {ev.upcoming && <RsvpButton eventId={ev.id} count={ev.count} variant="viewer" />}
      </div>
    </div>,
    document.body,
  );
}
