// GroupMe integration: message shape, short-term memory, image download, bot replies.
import { z } from "zod";
import { redis } from "@/lib/redis";

// Shape of the JSON GroupMe POSTs to our callback for every message in the group.
export const GroupMeMessage = z.object({
  id: z.string(),
  group_id: z.string(),
  user_id: z.string(),
  name: z.string(),
  sender_type: z.string(), // "user" | "bot" | "system"
  text: z.string().nullable().default(""),
  created_at: z.number(), // unix seconds
  attachments: z
    .array(z.object({ type: z.string(), url: z.string().optional(), reply_id: z.string().optional() }).passthrough())
    .default([]),
});
export type GroupMeMessage = z.infer<typeof GroupMeMessage>;

export const MENTION = /@yard\b/i;

// --- short-term memory: last 20 messages per group, kept 15 minutes, so "@yard" can mean "the post above" ---
const key = (groupId: string) => `groupme:${groupId}:recent`;

export async function remember(msg: GroupMeMessage): Promise<void> {
  try {
    await redis.multi().lpush(key(msg.group_id), JSON.stringify(msg)).ltrim(key(msg.group_id), 0, 19)
      .expire(key(msg.group_id), 15 * 60).exec();
  } catch {
    /* Redis down: we just lose "the post above" lookups; same-message tags still work */
  }
}

async function recent(groupId: string): Promise<GroupMeMessage[]> {
  try {
    const items = await redis.lrange(key(groupId), 0, 19);
    return items.map((s) => JSON.parse(s) as GroupMeMessage);
  } catch {
    return [];
  }
}

export const imageUrls = (m: GroupMeMessage) =>
  m.attachments.filter((a) => a.type === "image" && a.url).map((a) => a.url!);

const hasContent = (m: GroupMeMessage) =>
  imageUrls(m).length > 0 || (m.text ?? "").replace(MENTION, "").trim().length >= 12;

// Which post does "@yard" refer to? 1) the tag message itself if it has content,
// 2) the message it replies to, 3) the tagger's own last post, 4) the last post in the chat.
export async function resolveTarget(tag: GroupMeMessage): Promise<GroupMeMessage | null> {
  if (hasContent(tag)) return tag;
  const history = (await recent(tag.group_id)).filter((m) => m.id !== tag.id && m.sender_type === "user");
  const replyId = tag.attachments.find((a) => a.type === "reply")?.reply_id;
  if (replyId) {
    const replied = history.find((m) => m.id === replyId);
    if (replied) return replied;
  }
  return history.find((m) => m.user_id === tag.user_id && hasContent(m)) ?? history.find(hasContent) ?? null;
}

// --- rate limit: at most 15 ingestions per group per 10 minutes (protects the AI bill) ---
export async function allowIngest(groupId: string): Promise<boolean> {
  try {
    const k = `ratelimit:ingest:${groupId}`;
    const n = await redis.incr(k);
    if (n === 1) await redis.expire(k, 600);
    return n <= 15;
  } catch {
    return true; // fail open for the demo; Postgres de-dupe still prevents duplicates
  }
}

// Only download images from GroupMe's own image host (prevents SSRF: a crafted
// message can't make our server fetch internal URLs).
export async function downloadImage(url: string): Promise<{ mimeType: string; base64: string } | null> {
  const u = new URL(url);
  if (u.protocol !== "https:" || !u.hostname.endsWith(".groupme.com")) return null;
  const res = await fetch(u, { signal: AbortSignal.timeout(8_000) });
  if (!res.ok) return null;
  const mimeType = (res.headers.get("content-type") ?? "image/jpeg").split(";")[0];
  if (!mimeType.startsWith("image/")) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.byteLength > 10 * 1024 * 1024) return null;
  return { mimeType, base64: buf.toString("base64") };
}

// Post a message as the Yard bot. Without a bot id (local testing) we just log it.
export async function reply(text: string): Promise<void> {
  const botId = process.env.GROUPME_BOT_ID;
  if (!botId) {
    console.log("[yard would reply]", text);
    return;
  }
  const res = await fetch("https://api.groupme.com/v3/bots/post", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ bot_id: botId, text: text.slice(0, 1000) }),
  });
  if (!res.ok) console.error("GroupMe post failed:", res.status);
}
