// Rules for the organizer's "action link" (Register / Get tickets / Donate / More info), usually decoded from
// the QR code on a flyer (lib/qr.ts). Pure functions: no image code, safe to import from pages and tests.
export const ACTION_KINDS = ["register", "tickets", "donate", "info"] as const;
export type ActionKind = (typeof ACTION_KINDS)[number];
export type ActionLink = { url: string; kind: ActionKind };

// Only plain https links, no embedded credentials, sane length. Anything else (wifi configs, vCards,
// javascript:, http:) is dropped.
export function safeActionUrl(raw: string | null | undefined): string | null {
  if (!raw || raw.length > 2048) return null;
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  if (u.protocol !== "https:" || u.username || u.password || !u.hostname.includes(".")) return null;
  return u.href;
}

// Fallback when the AI didn't say what the link is for: guess from the URL itself.
export function kindFromUrl(url: string): ActionKind {
  const s = url.toLowerCase();
  if (/donat|givecampus|gofundme|cash\.app|venmo/.test(s)) return "donate";
  if (/ticket|eventbrite/.test(s)) return "tickets";
  if (/forms\.gle|forms\.office|forms\.cloud\.microsoft|docs\.google\.com\/forms|register|rsvp|signup|sign-up/.test(s)) return "register";
  return "info";
}

export function actionLink(raw: string | null | undefined, kind?: ActionKind | null): ActionLink | null {
  const url = safeActionUrl(raw);
  return url ? { url, kind: kind ?? kindFromUrl(url) } : null;
}

// Read back from an event's details JSON (written by ingest or the seed script).
export function actionOf(details: Record<string, unknown> | null | undefined): ActionLink | null {
  const a = details?.action as { url?: unknown; kind?: unknown } | undefined;
  if (!a || typeof a.url !== "string") return null;
  const url = safeActionUrl(a.url);
  if (!url) return null;
  const kind = ACTION_KINDS.includes(a.kind as ActionKind) ? (a.kind as ActionKind) : kindFromUrl(url);
  return { url, kind };
}
