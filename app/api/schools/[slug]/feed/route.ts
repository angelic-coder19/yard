// GET /api/schools/uapb/feed?limit=20  -> upcoming events for one campus (JSON)
import { connection, type NextRequest } from "next/server";
import { z } from "zod";
import { listEvents } from "@/lib/events";

const Params = z.object({
  slug: z.string().regex(/^[a-z0-9-]{2,40}$/),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export async function GET(req: NextRequest, ctx: RouteContext<"/api/schools/[slug]/feed">) {
  await connection(); // always read fresh from Postgres (no Next.js caching; Redis cache comes in Commit 9)
  const { slug } = await ctx.params;
  const parsed = Params.safeParse({ slug, limit: req.nextUrl.searchParams.get("limit") ?? undefined });
  if (!parsed.success) return Response.json({ error: "invalid parameters" }, { status: 400 });

  try {
    const events = await listEvents({ schoolSlug: parsed.data.slug, tab: "upcoming", limit: parsed.data.limit });
    return Response.json({ school: parsed.data.slug, count: events.length, events });
  } catch (err) {
    console.error("feed query failed:", (err as Error).message);
    return Response.json({ error: "feed unavailable" }, { status: 503 }); // no internals leaked to clients
  }
}
