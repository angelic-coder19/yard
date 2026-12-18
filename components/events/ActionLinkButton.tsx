// The organizer's own link, decoded from the QR code on the flyer (lib/qr.ts).
// Sits beside Yard's RSVP, never replaces it. The host is printed so students see where it goes before tapping.
import { ArrowUpRight, ClipboardCheck, HandHeart, Info, Ticket } from "lucide-react";
import type { ActionKind, ActionLink } from "@/lib/action-link";

const LABEL: Record<ActionKind, string> = { register: "Register", tickets: "Get tickets", donate: "Donate", info: "More info" };
const ICON = { register: ClipboardCheck, tickets: Ticket, donate: HandHeart, info: Info } as const;

const host = (url: string) => new URL(url).hostname.replace(/^www\./, "");

export function ActionLinkButton({ action, className = "" }: { action: ActionLink; className?: string }) {
  const Icon = ICON[action.kind];
  return (
    <a
      href={action.url}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className={`press flex h-[52px] w-full items-center gap-3 rounded-full border border-line-strong bg-surface pl-5 pr-4 text-ink transition-colors duration-[120ms] ease-[var(--ease)] hover:bg-sunken ${className}`}
    >
      <Icon size={20} strokeWidth={1.75} aria-hidden className="shrink-0" />
      <span className="text-[16px] font-semibold">{LABEL[action.kind]}</span>
      <span className="t-meta min-w-0 flex-1 truncate text-right text-muted">{host(action.url)}</span>
      <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden className="shrink-0 text-muted" />
      <span className="sr-only">(opens the organizer&apos;s link in a new tab)</span>
    </a>
  );
}
