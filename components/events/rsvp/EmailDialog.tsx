"use client";
// The one email dialog for RSVPs (mounted in the layout). Native <dialog>.showModal() gives
// focus trapping, Esc to close and a backdrop. Shown only the first time on a device.
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { emailDialog, rsvpStore } from "./store";

export function EmailDialog({ domain }: { domain: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const submitRef = useRef<((email: string) => Promise<string | null>) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => emailDialog.register((submit) => {
    submitRef.current = submit;
    setError(null);
    if (input.current) input.current.value = rsvpStore.email() ?? "";
    ref.current?.showModal();
  }), []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "");
    if (!submitRef.current) return;
    setPending(true);
    const err = await submitRef.current(email).catch(() => "Couldn't save your RSVP. Try again.");
    setPending(false);
    if (err) setError(err); else ref.current?.close();
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="rsvp-title"
      className="m-auto w-[min(92vw,420px)] rounded-[var(--radius-card)] border border-line bg-surface p-0 text-ink shadow-[var(--shadow-lift)] backdrop:bg-ink/40"
      onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 id="rsvp-title" className="t-h3">RSVP to this event</h2>
          <button type="button" onClick={() => ref.current?.close()} aria-label="Close" className="-m-2 flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-sunken hover:text-ink">
            <X size={20} strokeWidth={1.75} aria-hidden />
          </button>
        </div>
        <form onSubmit={onSubmit} className="mt-4">
          <label htmlFor="rsvp-email" className="t-meta text-ink">Your school email</label>
          <input
            id="rsvp-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            maxLength={254}
            ref={input}
            placeholder={`you@${domain}`}
            aria-invalid={!!error}
            aria-describedby="rsvp-help"
            className="mt-2 h-12 w-full rounded-[var(--radius-field)] border border-line bg-page px-4 text-[16px] text-ink placeholder:text-placeholder focus:border-ink focus:outline-none"
          />
          <p id="rsvp-help" role={error ? "alert" : undefined} className={`t-meta mt-2 ${error ? "text-danger" : "text-muted"}`}>
            {error ?? `Only @${domain} emails. We use it to count you once, and remember it on this device so next time is one tap.`}
          </p>
          <button
            type="submit"
            disabled={pending}
            className="press mt-5 inline-flex h-12 w-full items-center justify-center rounded-full bg-ink text-[16px] font-semibold text-page transition-colors hover:bg-ink-2 disabled:opacity-60"
          >
            {pending ? "Saving…" : "Count me in"}
          </button>
        </form>
      </div>
    </dialog>
  );
}
