"use client";
// Toasts (DESIGN.md §8.9): navy, bottom-center on mobile / bottom-right on desktop, 4s, aria-live polite.
import { useEffect, useState } from "react";

type T = { id: number; text: string; action?: { label: string; run: () => void }; ms: number };
let listeners: ((t: T) => void)[] = [];
let nextId = 1;

export function toast(text: string, opts: { action?: T["action"]; ms?: number } = {}) {
  const t = { id: nextId++, text, action: opts.action, ms: opts.ms ?? 4000 };
  listeners.forEach((l) => l(t));
}

export function Toaster() {
  const [items, setItems] = useState<T[]>([]);
  useEffect(() => {
    const add = (t: T) => {
      setItems((xs) => [...xs.slice(-2), t]);
      setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== t.id)), t.ms);
    };
    listeners.push(add);
    return () => { listeners = listeners.filter((l) => l !== add); };
  }, []);
  return (
    <div
      aria-live="polite"
      className="toast-zone pointer-events-none fixed inset-x-0 z-[60] flex flex-col items-center gap-2 px-4 md:inset-x-auto md:right-6 md:items-end"
    >
      {items.map((t) => (
        <div key={t.id} className="fade-up pointer-events-auto flex min-h-12 items-center gap-4 rounded-[14px] bg-ink px-4 py-3 text-[15px] text-page shadow-[var(--shadow-lift)]">
          <span>{t.text}</span>
          {t.action && (
            <button
              type="button"
              onClick={() => { t.action?.run(); setItems((xs) => xs.filter((x) => x.id !== t.id)); }}
              className="-my-2 min-h-11 rounded-full px-3 font-semibold text-gold hover:bg-ink-2"
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
