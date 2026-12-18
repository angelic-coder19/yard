"use client";
// Small client pieces for the event detail page.
import { useEffect } from "react";
import { Share2 } from "lucide-react";
import { shareEvent } from "./FlyerViewer";

export function ShareButton({ title, id, className = "" }: { title: string; id: string; className?: string }) {
  return (
    <button type="button" onClick={() => shareEvent(title, id)} aria-label="Share event" className={`press flex items-center justify-center rounded-full ${className}`}>
      <Share2 size={20} strokeWidth={1.75} aria-hidden />
    </button>
  );
}

/** Marks the page as having a sticky bottom bar, so toasts sit above it. */
export function ActionBarMarker() {
  useEffect(() => {
    document.body.dataset.actionBar = "";
    return () => { delete document.body.dataset.actionBar; };
  }, []);
  return null;
}
