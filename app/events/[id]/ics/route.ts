// GET /events/123/ics -> a calendar file for one event ("Add to calendar"). No email needed.
import { connection, type NextRequest } from "next/server";
import { getCampus } from "@/config/campuses";
import { getEvent } from "@/lib/events";
import { buildIcs } from "@/lib/ics";

export async function GET(req: NextRequest, ctx: RouteContext<"/events/[id]/ics">) {
  await connection();
  const { id } = await ctx.params;
  const campus = getCampus();
  try {
    const e = await getEvent(campus.id, id); // validates the id format itself
    if (!e || !e.starts_at) return new Response("not found", { status: 404 }); // TBA: nothing to add yet
    const base = process.env.PUBLIC_BASE_URL ?? req.nextUrl.origin;
    const body = buildIcs({
      id: e.id, title: e.title, description: e.description, location: e.location,
      startsAt: e.starts_at, endsAt: e.ends_at, timeStated: e.details?.time_stated !== false,
      timeZone: campus.timeZone, url: `${base}/events/${e.id}`,
    });
    return new Response(body, {
      headers: {
        "content-type": "text/calendar; charset=utf-8",
        "content-disposition": `attachment; filename="yard-event-${e.id}.ics"`,
      },
    });
  } catch (err) {
    console.error("[ics] failed:", (err as Error).message);
    return new Response("unavailable", { status: 503 });
  }
}
