// GroupMe calls this URL for EVERY message in the group.
// Yard only acts when a message contains "@yard"; everything else is kept in a
// 15-minute Redis buffer (so "@yard" can refer to the post above) and then forgotten.
import { timingSafeEqual } from "node:crypto";
import { after, type NextRequest } from "next/server";
import {
  GroupMeMessage, MENTION, allowIngest, downloadImage, imageUrls, remember, reply, resolveTarget,
} from "@/lib/groupme";
import { ingestChatPost } from "@/lib/ingest";
import { getCampus } from "@/config/campuses";

// Which campus this bot serves comes from config (one bot per campus for the demo).
const campus = getCampus();
const SCHOOL = { slug: campus.id, timezone: campus.timeZone };

function tokenOk(given: string | null): boolean {
  const expected = process.env.GROUPME_CALLBACK_TOKEN ?? "";
  if (!given || !expected) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  // 1. Only GroupMe (which knows the secret URL) may call us.
  if (!tokenOk(req.nextUrl.searchParams.get("token"))) {
    return new Response("unauthorized", { status: 401 });
  }

  // 2. Validate the payload shape; never trust incoming JSON.
  const parsed = GroupMeMessage.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new Response("bad payload", { status: 400 });
  const msg = parsed.data;

  // 3. Ignore bots (including Yard itself, or we'd reply to our own replies forever) and other groups.
  const allowedGroup = process.env.GROUPME_GROUP_ID;
  if (msg.sender_type !== "user") return new Response("ignored");
  if (allowedGroup && msg.group_id !== allowedGroup) return new Response("ignored");

  await remember(msg);
  if (!MENTION.test(msg.text ?? "")) return new Response("ok");

  // 4. Answer GroupMe immediately; do the slow AI work after the response is sent.
  after(async () => {
    try {
      const target = await resolveTarget(msg);
      if (!target) {
        await reply("👋 Tag me in the same message as your event, or right after you post the flyer!");
        return;
      }
      if (!(await allowIngest(msg.group_id))) {
        await reply("⏳ I'm getting a lot of events at once. Give me a few minutes!");
        return;
      }
      const urls = imageUrls(target);
      const images = (await Promise.all(urls.slice(0, 2).map(downloadImage))).filter((x) => x !== null);
      const base = process.env.PUBLIC_BASE_URL ?? "http://localhost:3000";
      const outcome = await ingestChatPost(
        {
          text: (target.text ?? "").replace(MENTION, "").trim(),
          images,
          postedAt: new Date(target.created_at * 1000),
          timezone: SCHOOL.timezone,
          schoolSlug: SCHOOL.slug,
          sourceRef: `groupme:${target.id}`,
          imageUrl: urls[0] ?? null,
          author: target.name,
        },
        `${base}/`,
      );
      console.log(`[groupme] ${outcome.kind} (message ${target.id})`);
      await reply(outcome.reply);
    } catch (err) {
      console.error("[groupme] handler failed:", (err as Error).message);
      await reply("😵 Something went wrong on my end. Try tagging me again in a minute.").catch(() => {});
    }
  });

  return new Response("ok");
}
