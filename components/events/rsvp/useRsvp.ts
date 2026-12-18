"use client";
// One RSVP hook for every RSVP button (DESIGN.md §10.3, MOBILE.md §5.4):
// optimistic toggle, rollback with a toast on error, "RSVP removed · Undo".
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { cancelRsvpAction, rsvpAction, type RsvpReply } from "@/app/events/[id]/actions";
import { toast } from "@/components/ui/Toast";
import { countBus, emailDialog, rsvpStore } from "./store";

export function useRsvp(eventId: string, serverCount: number) {
  const router = useRouter();
  const stored = useSyncExternalStore(rsvpStore.subscribe, () => rsvpStore.token(eventId) !== null, () => false);
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  // A local count wins until the server sends a newer one (base = the server count it was based on).
  const [local, setLocal] = useState<{ count: number; base: number } | null>(null);
  const [popped, setPopped] = useState(false); // play the check pop only after a tap, not on load

  useEffect(() => countBus.on((m) => { if (m.id === eventId) setLocal({ count: m.count, base: m.base }); }), [eventId]);

  const going = optimistic ?? stored;
  const count = local && local.base === serverCount ? local.count : serverCount;
  const setCount = useCallback((n: number) => countBus.emit({ id: eventId, count: n, base: serverCount }), [eventId, serverCount]);

  const fail = useCallback((r: Extract<RsvpReply, { ok: false }>) => {
    setOptimistic(null);
    setCount(serverCount);
    toast(r.code === "EVENT_ENDED" ? "This event has ended" : r.message);
    if (r.code === "EVENT_ENDED") router.refresh(); // re-render as a past event
  }, [router, serverCount, setCount]);

  const join = useCallback(async (email: string): Promise<RsvpReply> => {
    const r = await rsvpAction(eventId, email);
    if (r.ok) {
      rsvpStore.setEmail(email.trim().toLowerCase());
      rsvpStore.setToken(eventId, r.token ?? null);
      setCount(r.count);
    }
    return r;
  }, [eventId, setCount]);

  const add = useCallback(async () => {
    const email = rsvpStore.email();
    if (email) {
      setOptimistic(true); setPopped(true); setCount(count + 1);
      const r = await join(email);
      setOptimistic(null);
      if (r.ok) { toast("You're going. We'll see you there."); return; }
      if (r.code === "INVALID_EMAIL") rsvpStore.setEmail(null);
      fail(r);
      return;
    }
    emailDialog.ask(async (typed) => {
      const r = await join(typed);
      if (r.ok) { setPopped(true); toast("You're going. We'll see you there."); return null; }
      if (r.code === "EVENT_ENDED") { fail(r); return null; }
      return r.message;
    });
  }, [count, fail, join, setCount]);

  const remove = useCallback(async () => {
    const token = rsvpStore.token(eventId);
    if (!token) return;
    setOptimistic(false); setCount(Math.max(0, count - 1));
    const r = await cancelRsvpAction(eventId, token);
    setOptimistic(null);
    if (!r.ok) { fail(r); return; }
    rsvpStore.setToken(eventId, null);
    setCount(r.count);
    toast("RSVP removed.", { ms: 5000, action: rsvpStore.email() ? { label: "Undo", run: () => { void add(); } } : undefined });
  }, [add, count, eventId, fail, setCount]);

  return { going, count, popped, toggle: going ? remove : add };
}
