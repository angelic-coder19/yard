"use client";
// Device-side RSVP state. No accounts: this device remembers
//   - the student's campus email (so the next RSVP is one tap), and
//   - a cancel token per event it RSVP'd to (proof it may remove that RSVP).
// Both live only in this browser's localStorage. Every RSVP button for the same event stays in sync.

const EMAIL = "yard:email";
const tokenKey = (id: string) => `yard:rsvp:${id}`;
const subs = new Set<() => void>();

function read(k: string): string | null {
  try { return localStorage.getItem(k); } catch { return null; }
}
function write(k: string, v: string | null) {
  try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* private mode */ }
  subs.forEach((f) => f());
}

export const rsvpStore = {
  subscribe(f: () => void) {
    subs.add(f);
    const onStorage = () => f(); // other tabs
    window.addEventListener("storage", onStorage);
    return () => { subs.delete(f); window.removeEventListener("storage", onStorage); };
  },
  token: (id: string) => read(tokenKey(id)),
  setToken: (id: string, t: string | null) => write(tokenKey(id), t),
  email: () => read(EMAIL),
  setEmail: (e: string | null) => write(EMAIL, e),
};

// Live counts shared between buttons on the same page (card, viewer, sticky bar).
type CountMsg = { id: string; count: number; base: number };
const countSubs = new Set<(m: CountMsg) => void>();
export const countBus = {
  emit: (m: CountMsg) => countSubs.forEach((f) => f(m)),
  on: (f: (m: CountMsg) => void) => { countSubs.add(f); return () => { countSubs.delete(f); }; },
};

// The email dialog is mounted once (in the layout); buttons ask it for an email.
// `submit` returns an error message to show, or null when the RSVP succeeded.
type Ask = (submit: (email: string) => Promise<string | null>) => void;
let asker: Ask | null = null;
export const emailDialog = {
  register(a: Ask) { asker = a; return () => { if (asker === a) asker = null; }; },
  ask(submit: (email: string) => Promise<string | null>) { asker?.(submit); },
};
