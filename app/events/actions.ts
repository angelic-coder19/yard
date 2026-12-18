"use server";
// Live result count for the filter sheet's "Show 12 events" button. Input is validated like the page's.
import { z } from "zod";
import { getCampus } from "@/config/campuses";
import { CATEGORY_IDS } from "@/config/categories";
import { countEvents } from "@/lib/events";
import { localDay } from "@/lib/time";

const Input = z.object({
  tab: z.enum(["upcoming", "past"]),
  q: z.string().trim().max(80).optional(),
  category: z.enum(CATEGORY_IDS).optional(),
  when: z.enum(["today", "week", "weekend"]).optional(),
  free: z.boolean().optional(),
});

export async function countAction(raw: unknown): Promise<number | null> {
  const p = Input.safeParse(raw);
  if (!p.success) return null;
  const campus = getCampus();
  try {
    return await countEvents({
      schoolSlug: campus.id, ...p.data, q: p.data.q || undefined,
      timeZone: campus.timeZone, today: localDay(new Date(), campus.timeZone),
    });
  } catch {
    return null;
  }
}
