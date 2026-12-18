"use client";
// RSVP buttons (DESIGN.md §10.3, MOBILE.md §5.4). All variants share useRsvp, so they stay in sync.
//   pill   - desktop card: 36px secondary pill (44px touch area)
//   big    - phone card / sticky bar: full-width 52px gold button with the count inside
//   detail - desktop detail page: 52px pill with the count beside it
//   viewer - compact gold button in the flyer viewer
import { Check, Hand } from "lucide-react";
import { useRsvp } from "./rsvp/useRsvp";

type Variant = "pill" | "big" | "detail" | "viewer";

export function RsvpButton({ eventId, count: serverCount, variant, className = "" }: {
  eventId: string; count: number; variant: Variant; className?: string;
}) {
  const { going, count, popped, toggle } = useRsvp(eventId, serverCount);
  const check = <Check size={18} strokeWidth={2.25} aria-hidden className={`${popped ? "pop" : ""} ${variant === "big" ? "text-gold" : "text-success"}`} />;
  const label = going ? "You're going. Tap to cancel your RSVP" : "RSVP";
  const stop = (e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation(); void toggle(); };

  if (variant === "big") {
    return (
      <button
        type="button"
        onClick={stop}
        aria-pressed={going}
        aria-label={label}
        className={`press relative z-10 flex h-[52px] w-full items-center justify-between gap-3 rounded-2xl px-5 text-[17px] font-semibold ${going ? `bg-ink text-page ${popped ? "ring-once" : ""}` : "bg-gold text-ink active:bg-gold-hover"} ${className}`}
      >
        <span className="flex items-center gap-2">
          {going ? check : <Hand size={20} strokeWidth={1.75} aria-hidden />}
          {going ? "You're going" : "RSVP"}
        </span>
        {count > 0 && <span className={`tabular text-[15px] font-medium ${going ? "text-line-strong" : "text-ink-2"}`}>{count} going</span>}
      </button>
    );
  }

  if (variant === "viewer") {
    return (
      <button
        type="button"
        onClick={stop}
        aria-pressed={going}
        aria-label={label}
        className={`press inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-5 text-[15px] font-semibold ${going ? "bg-page text-ink" : "bg-gold text-ink"}`}
      >
        {going && check}
        {going ? "Going" : "RSVP"}
      </button>
    );
  }

  const tall = variant === "detail";
  return (
    <div className={`relative z-10 flex items-center gap-3 ${className}`}>
      {tall && <span className="t-meta tabular text-muted">{count > 0 ? `${count} going` : "Be the first to RSVP"}</span>}
      {!tall && count > 0 && <span className="t-meta tabular text-muted">{count} going</span>}
      {/* 36px pill inside a 44px touch target (DESIGN.md §14) */}
      <button
        type="button"
        onClick={stop}
        aria-pressed={going}
        aria-label={label}
        className={`group/rsvp press -m-1 inline-flex items-center p-1 ${tall ? "" : ""}`}
      >
        <span
          className={`inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors duration-200 ${tall ? "h-[52px] min-w-36 px-7 text-[16px]" : "h-9 min-w-24 px-4 text-[14px]"} ${going ? "bg-gold-tint text-ink" : "border border-line bg-surface text-ink hover:bg-sunken"}`}
        >
          {going ? (
            <>
              <span className="flex items-center gap-1.5 group-hover/rsvp:hidden group-focus-visible/rsvp:hidden">{check}Going</span>
              <span className="hidden group-hover/rsvp:inline group-focus-visible/rsvp:inline">Can&apos;t go?</span>
            </>
          ) : "RSVP"}
        </span>
      </button>
    </div>
  );
}
