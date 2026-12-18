// Ingestion pipeline for chat posts: AI extraction -> validation -> de-dupe -> Postgres.
// Returns the message Yard should reply with in the chat.
import { z } from "zod";
import { extractEvent, type PostInput } from "@/lib/ai/extract-event";
import { upsertEvent } from "@/lib/events";
import { formatWhen } from "@/lib/format";
import { actionLink } from "@/lib/action-link";
import { decodeQr } from "@/lib/qr";

const DAY = 24 * 60 * 60 * 1000;

// Our rules, enforced in code regardless of what the model said.
const Valid = z.object({
  title: z.string().trim().min(3).max(120),
  organization: z.string().trim().max(120).nullable(),
  startsAt: z.date(),
  endsAt: z.date().nullable(),
  location: z.string().trim().max(200).nullable(),
  description: z.string().trim().max(1000).nullable(),
});

function toDate(s: string | null): Date | null {
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

export type IngestOutcome = { kind: "added" | "duplicate" | "not_event" | "needs_info" | "error"; reply: string };

export async function ingestChatPost(
  post: PostInput & { schoolSlug: string; sourceRef: string; imageUrl: string | null; author: string },
  feedUrl: string,
): Promise<IngestOutcome> {
  let x;
  // The QR is decoded from pixels in parallel with the AI call; only the first flyer with a readable code counts.
  const qr = Promise.all(post.images.map((img) => decodeQr(Buffer.from(img.base64, "base64"))))
    .then((hits) => hits.find(Boolean) ?? null);
  try {
    x = await extractEvent(post);
  } catch (err) {
    console.error("extraction failed:", (err as Error).message);
    return { kind: "error", reply: "😵 I couldn't read that one just now. Tag me again in a minute?" };
  }

  if (!x.is_event) {
    return { kind: "not_event", reply: "🤔 I don't see an event in that post. Post the flyer or details (what, when, where) and tag @yard!" };
  }

  const startsAt = toDate(x.starts_at);
  const missing: string[] = [];
  if (!x.title) missing.push("a title");
  if (!startsAt) missing.push("the date");
  if (missing.length) {
    return { kind: "needs_info", reply: `📝 Almost! I couldn't find ${missing.join(" or ")}. Repost with it and tag @yard.` };
  }

  // Sanity window: a chat post about an event 2 months ago or 1+ year out is almost certainly a misread.
  const now = post.postedAt.getTime();
  if (startsAt!.getTime() < now - 2 * DAY || startsAt!.getTime() > now + 365 * DAY) {
    return { kind: "needs_info", reply: "📅 That date looks off to me. Can you repost with the full date (like Dec 5, 8 PM)?" };
  }

  const parsed = Valid.safeParse({
    title: x.title,
    organization: x.organization,
    startsAt,
    endsAt: toDate(x.ends_at),
    location: x.location,
    description: x.description,
  });
  if (!parsed.success) {
    return { kind: "needs_info", reply: "📝 I got part of it, but some details didn't look right. Repost with what, when, and where?" };
  }
  const v = parsed.data;
  const endsAt = v.endsAt && v.endsAt >= v.startsAt ? v.endsAt : null;

  const action = actionLink(await qr, x.qr_purpose);

  const result = await upsertEvent({
    schoolSlug: post.schoolSlug,
    organization: v.organization,
    title: v.title,
    description: v.description,
    location: v.location,
    startsAt: v.startsAt,
    endsAt,
    category: x.category,
    imageUrl: post.imageUrl,
    source: "groupme",
    sourceRef: post.sourceRef,
    details: {
      time_stated: x.time_stated,
      cost: x.cost,
      dress_code: x.dress_code,
      links: x.links,
      ...(action ? { action } : {}),
      posted_by: post.author,
      raw_text: post.text.slice(0, 2000),
    },
  });

  const when = formatWhen(v.startsAt, post.timezone, x.time_stated);
  const where = v.location ? ` · ${v.location}` : "";
  if (result.status === "duplicate") {
    return { kind: "duplicate", reply: `👍 Already on the feed: ${v.title}, ${when}${where}.\n${feedUrl}events/${result.id}` };
  }
  // Link straight to the event page, so the chat preview shows the flyer (MOBILE.md §9.1).
  return { kind: "added", reply: `✅ Added to Yard: ${v.title}, ${when}${where}\nRSVP here: ${feedUrl}events/${result.id}` };
}
