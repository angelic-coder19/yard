// Flyer image (MOBILE.md §10). Local flyers go through next/image (resized per screen; the
// stored width/height reserve the space so nothing jumps). Remote ones (e.g. GroupMe) load as-is.
import Image from "next/image";
import type { FeedEvent } from "@/lib/events";

export type FlyerMeta = { w: number; h: number; color: string };

export function flyerMeta(e: Pick<FeedEvent, "details">): FlyerMeta | null {
  const f = e.details?.flyer as Partial<FlyerMeta> | undefined;
  return f && f.w && f.h ? { w: f.w, h: f.h, color: f.color ?? "var(--color-ink)" } : null;
}

/** h/w clamped to the 1:1 .. 4:5 range the phone card allows (MOBILE.md §5.1). */
export function cardRatio(m: FlyerMeta | null): string {
  if (!m) return "4 / 5";
  const r = Math.min(Math.max(m.h / m.w, 1), 1.25);
  return `1 / ${r.toFixed(3)}`;
}

export function Flyer({ src, alt, fit = "cover", sizes, priority = false, className = "" }: {
  src: string; alt: string; fit?: "cover" | "contain"; sizes: string; priority?: boolean; className?: string;
}) {
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      unoptimized={!src.startsWith("/")}
      className={`${fit === "cover" ? "object-cover object-top" : "object-contain"} ${className}`}
    />
  );
}
