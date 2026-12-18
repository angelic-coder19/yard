"use client";
import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function SchoolChip({ shortName, name, logo }: { shortName: string; name: string; logo?: string }) {
  const [open, setOpen] = useState(false);
  const [logoOk, setLogoOk] = useState(true); // hide the logo if the file isn't there
  const img = useRef<HTMLImageElement>(null);
  // the image may fail before React hydrates (onError never fires then), so check once on mount
  useEffect(() => { if (img.current?.complete && img.current.naturalWidth === 0) setLogoOk(false); }, []);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={`Your school: ${name}. Change school`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="press t-meta inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-4 md:h-11 text-ink transition-colors duration-[120ms] hover:bg-sunken"
      >
        {logo && logoOk && (
          // eslint-disable-next-line @next/next/no-img-element -- tiny static file
          <img ref={img} src={logo} alt="" onError={() => setLogoOk(false)} className="-ml-1.5 h-6 w-6 rounded-full object-contain md:h-7 md:w-7" />
        )}
        {shortName} <ChevronDown size={16} strokeWidth={1.75} aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-12 z-40 w-64 rounded-[14px] border border-line bg-surface p-2 shadow-[var(--shadow-lift)]">
          <p role="menuitem" className="t-meta rounded-lg bg-gold-tint px-3 py-2 text-ink">{name}</p>
          <p className="t-meta px-3 py-2 text-muted">More schools coming soon</p>
        </div>
      )}
    </div>
  );
}
