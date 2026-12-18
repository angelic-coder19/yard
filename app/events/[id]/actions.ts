"use server";
// Server actions behind the RSVP button. Validate everything; never echo or log the email.
import { headers } from "next/headers";
import { getCampus } from "@/config/campuses";
import { campusEmail } from "@/lib/campus-email";
import { allowRsvp, cancelRsvp, rsvpByEmail } from "@/lib/rsvp";

export type RsvpReply =
  | { ok: true; going: boolean; count: number; token?: string; already?: boolean }
  | { ok: false; code: "INVALID_EMAIL" | "RATE_LIMITED" | "EVENT_ENDED" | "NOT_FOUND" | "ERROR"; message: string };

async function limited(): Promise<boolean> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  return !(await allowRsvp(ip));
}

export async function rsvpAction(eventId: string, email: string): Promise<RsvpReply> {
  const campus = getCampus();
  const parsed = campusEmail(campus.emailDomains).safeParse(email);
  if (!parsed.success) return { ok: false, code: "INVALID_EMAIL", message: `Use your @${campus.emailDomains[0]} email.` };
  if (await limited()) return { ok: false, code: "RATE_LIMITED", message: "Too many tries. Wait a few minutes and try again." };
  try {
    const r = await rsvpByEmail(campus.id, String(eventId), parsed.data);
    if (r.status === "ended") return { ok: false, code: "EVENT_ENDED", message: "This event has ended" };
    if (r.status === "not_found") return { ok: false, code: "NOT_FOUND", message: "We couldn't find that event." };
    return { ok: true, going: true, count: r.count, token: r.token, already: r.already };
  } catch (err) {
    console.error("[rsvp] failed:", (err as Error).message); // no email in logs
    return { ok: false, code: "ERROR", message: "Couldn't save your RSVP. Try again." };
  }
}

export async function cancelRsvpAction(eventId: string, token: string): Promise<RsvpReply> {
  if (await limited()) return { ok: false, code: "RATE_LIMITED", message: "Too many tries. Wait a few minutes and try again." };
  try {
    const count = await cancelRsvp(String(eventId), String(token));
    if (count === null) return { ok: false, code: "NOT_FOUND", message: "We couldn't find that event." };
    return { ok: true, going: false, count };
  } catch (err) {
    console.error("[rsvp] cancel failed:", (err as Error).message);
    return { ok: false, code: "ERROR", message: "Couldn't save your RSVP. Try again." };
  }
}
