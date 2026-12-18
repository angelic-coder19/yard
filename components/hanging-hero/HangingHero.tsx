"use client";
// Home hero. Tablet/desktop: category cards hanging on strings, swaying in a light breeze (DESIGN.md §6.2).
// Phones: no hanging cards; the flyer deck instead (MOBILE.md §3).
import Link from "next/link";
import { useEffect, useRef } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { prefersReducedMotion, velocityTracker } from "@/lib/motion/spring";
import { makeSway, push, startSway, type Sway } from "./useSway";
import { CategoryIcon } from "./icons";
import { FlyerDeck, type DeckCard } from "./FlyerDeck";
import { Flyer } from "@/components/events/Flyer";

export type HeroCard = { category: string; label: string; image: string | null; href: string };

const TILES = ["bg-ink text-gold-tint", "bg-gold-tint text-ink", "bg-sunken text-ink"];
type Shape = "arch" | "circle" | "rect";
type Slot = { x: number; len: number; w: number; shape: Shape; tilt: number };

// x = anchor position (% of width); len = string length (px). Kept clear of the headline safe zone.
const DESKTOP: Slot[] = [
  { x: 6, len: 90, w: 170, shape: "arch", tilt: -4 },
  { x: 12, len: 400, w: 140, shape: "circle", tilt: 3 },
  { x: 8, len: 580, w: 190, shape: "rect", tilt: 4 },
  { x: 31, len: 60, w: 150, shape: "arch", tilt: 3 },
  { x: 67, len: 70, w: 150, shape: "circle", tilt: -3 },
  { x: 93, len: 100, w: 170, shape: "arch", tilt: 4 },
  { x: 88, len: 370, w: 150, shape: "arch", tilt: -4 },
  { x: 93, len: 590, w: 180, shape: "circle", tilt: -3 },
];
const TABLET: Slot[] = [
  { x: 10, len: 60, w: 140, shape: "arch", tilt: -4 },
  { x: 10, len: 410, w: 130, shape: "circle", tilt: 3 },
  { x: 50, len: 50, w: 140, shape: "rect", tilt: 3 },
  { x: 90, len: 80, w: 140, shape: "arch", tilt: 4 },
  { x: 90, len: 410, w: 130, shape: "arch", tilt: -4 },
];

const shapeClass = (s: Shape) => (s === "arch" ? "radius-arch" : s === "circle" ? "rounded-full" : "rounded-[var(--radius-card)]");

function Hanging({ card, slot, i, register }: {
  card: HeroCard; slot: Slot; i: number; register: (el: HTMLDivElement | null, len: number) => void;
}) {
  const h = slot.shape === "circle" ? slot.w : Math.round(slot.w * 1.2);
  return (
    <div
      ref={(el) => register(el, slot.len)}
      data-len={slot.len}
      className="absolute top-[-20px] will-change-transform"
      style={{ left: `calc(${slot.x}% - ${slot.w / 2}px)`, width: slot.w, transformOrigin: "50% 0", transform: `rotate(0rad)`, zIndex: 1000 - slot.len }}
    >
      <div className="mx-auto w-px bg-line-strong/60" style={{ height: slot.len }} />
      <div className="mx-auto -mt-[3px] h-1.5 w-1.5 rounded-full bg-line-strong" />
      <Link
        href={card.href}
        aria-label={`Browse ${card.label} events`}
        className="group mt-1 block outline-none"
        style={{ transform: `rotate(${slot.tilt}deg)` }}
      >
        <div
          className={`${shapeClass(slot.shape)} overflow-hidden border border-line shadow-[var(--shadow-card)] transition-shadow group-hover:shadow-[var(--shadow-lift)] group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-gold`}
          style={{ height: h }}
        >
          {card.image ? (
            <div className="relative h-full w-full"><Flyer src={card.image} alt="" sizes={`${slot.w}px`} /></div>
          ) : (
            <div className={`flex h-full w-full items-center justify-center ${TILES[i % TILES.length]}`}>
              <CategoryIcon id={card.category} size={Math.round(slot.w * 0.32)} />
            </div>
          )}
        </div>
        <p className="t-label mt-3 text-center text-muted">{card.label}</p>
      </Link>
    </div>
  );
}

export function HangingHero({ cards, deck, campusShortName }: { cards: HeroCard[]; deck: DeckCard[]; campusShortName: string }) {
  const root = useRef<HTMLElement>(null);
  const els = useRef(new Map<HTMLDivElement, number>());
  const register = (el: HTMLDivElement | null, len: number) => { if (el) els.current.set(el, len); };

  useEffect(() => {
    const reduced = prefersReducedMotion();
    // Only animate the set that's visible at this breakpoint (none on phones).
    const items: Sway[] = [...els.current.keys()].filter((el) => el.offsetParent !== null).map(makeSway);
    if (items.length === 0) return;
    const loop = startSway(items, reduced);

    // Pointer speed comes from one window-level tracker; a card is pushed once when the pointer ENTERS it.
    const vt = velocityTracker();
    const onWinMove = (e: PointerEvent) => vt.add(e.clientX, e.clientY);
    window.addEventListener("pointermove", onWinMove, { passive: true });
    const cleanups: (() => void)[] = [() => window.removeEventListener("pointermove", onWinMove)];
    for (const s of items) {
      const onEnter = (e: PointerEvent) => { if (e.pointerType === "mouse") push(s, vt.get().vx); };
      const onDown = (e: PointerEvent) => { if (e.pointerType !== "mouse") push(s, 600 * (Math.random() < 0.5 ? -1 : 1)); }; // tap nudge
      const hold = () => { s.held = true; };
      const release = () => { s.held = false; };
      s.el.addEventListener("pointerenter", onEnter);
      s.el.addEventListener("pointerdown", onDown);
      s.el.addEventListener("focusin", hold);
      s.el.addEventListener("focusout", release);
      cleanups.push(() => {
        s.el.removeEventListener("pointerenter", onEnter);
        s.el.removeEventListener("pointerdown", onDown);
        s.el.removeEventListener("focusin", hold);
        s.el.removeEventListener("focusout", release);
      });
    }

    // Pause when offscreen or the tab is hidden.
    let visible = true;
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !document.hidden) loop.resume(); else loop.pause();
    });
    if (root.current) io.observe(root.current);
    const onVis = () => (document.hidden || !visible ? loop.pause() : loop.resume());
    document.addEventListener("visibilitychange", onVis);

    return () => {
      loop.stop();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      cleanups.forEach((c) => c());
    };
  }, []);

  const pick = (slots: Slot[]) => slots.map((slot, i) => ({ slot, card: cards[i % Math.max(cards.length, 1)] })).filter((x) => x.card);

  const headline = (
    <h1 className="t-display text-ink">
      Every campus event,
      <br />
      in{" "}
      <span className="relative inline-block whitespace-nowrap">
        <span aria-hidden className="absolute inset-x-[-6px] bottom-[6%] h-[70%] -rotate-1 rounded-xl bg-gold" />
        <span className="relative">one feed.</span>
      </span>
    </h1>
  );
  const orgLink = (
    <Link href="/#organizers" className="t-meta inline-flex min-h-11 items-center text-muted underline-offset-4 hover:text-ink hover:underline">
      Run an org? Add Yard to your group chat →
    </Link>
  );

  return (
    <>
      {/* phones: headline, deck, CTA (MOBILE.md §3.1) */}
      <section className="px-4 pb-12 pt-8 text-center md:hidden">
        {headline}
        <p className="mx-auto mt-3 max-w-[32ch] text-[16px] leading-6 text-muted">Flick through what&apos;s coming up.</p>
        {deck.length > 0 && <div className="mt-8"><FlyerDeck cards={deck} /></div>}
        <div className="mt-8 flex flex-col items-center gap-2">
          <ButtonLink href="/events" arrow full>Browse all events</ButtonLink>
          {orgLink}
        </div>
      </section>

      <section ref={root} className="relative hidden overflow-hidden bg-page md:block" style={{ minHeight: "min(100svh, 900px)" }}>
        <div className="hidden lg:block">{pick(DESKTOP).map(({ slot, card }, i) => <Hanging key={`d${i}`} card={card} slot={slot} i={i} register={register} />)}</div>
        <div className="hidden md:block lg:hidden">{pick(TABLET).map(({ slot, card }, i) => <Hanging key={`t${i}`} card={card} slot={slot} i={i} register={register} />)}</div>

        <div className="relative z-10 mx-auto flex max-w-[760px] flex-col items-center px-4 pb-20 pt-[310px] text-center lg:pt-[300px]">
          {headline}
          <p className="t-body-lg mt-6 max-w-[42ch] text-muted xl:max-w-[52ch]">
            Yard pulls events from group chats and your school&apos;s calendar, so you never miss what&apos;s happening at {campusShortName}.
          </p>
          <div className="mt-8 flex flex-col items-center gap-4">
            <ButtonLink href="/events" arrow>Browse events</ButtonLink>
            {orgLink}
          </div>
        </div>
      </section>
    </>
  );
}
