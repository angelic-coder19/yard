// Seed real past/upcoming campus events from data/events.json (gathered from public org posts).
// Flyers in data/flyers/ are copied to public/flyers/ (both git-ignored: other people's posts).
// Safe to re-run: each item upserts by its source URL. Run: npm run db:seed
import { copyFile, mkdir, readFile, access } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { z } from "zod";
import { pool } from "@/lib/db";
import { upsertEvent } from "@/lib/events";
import { categorizeBatch } from "@/lib/ai/categorize";
import { actionLink, type ActionLink } from "@/lib/action-link";
import { decodeQr } from "@/lib/qr";

const Item = z.object({
  title: z.string().min(1),
  org: z.string().nullable().default(null),
  starts_at: z.string().nullable(),
  ends_at: z.string().nullable().default(null),
  location: z.string().nullable().default(null),
  description: z.string().nullable().default(null),
  source_url: z.string().nullable().default(null),
  flyer: z.string().nullable().default(null),
});

const root = process.cwd();
const items = z.array(Item).parse(JSON.parse(await readFile(path.join(root, "data/events.json"), "utf8")));

let categories = new Map<number, string>();
try {
  categories = await categorizeBatch(items.map((i) => ({ title: i.title, org: i.org ?? "", description: i.description })));
} catch (err) {
  console.warn("categorize failed, seeding without categories:", (err as Error).message);
}

await mkdir(path.join(root, "public/flyers"), { recursive: true });
const exists = (p: string) => access(p).then(() => true, () => false);
const counts = { inserted: 0, updated: 0, duplicate: 0, flyers: 0, qr: 0 };

for (const [i, it] of items.entries()) {
  let imageUrl: string | null = null;
  let flyer: { w: number; h: number; color: string } | null = null;
  let action: ActionLink | null = null;
  if (it.flyer) {
    const src = path.join(root, "data", it.flyer);
    const name = path.basename(it.flyer);
    if (await exists(src)) {
      await copyFile(src, path.join(root, "public/flyers", name));
      imageUrl = `/flyers/${name}`;
      // Size + dominant color (MOBILE.md §10): the layout reserves the right box before the image loads.
      const img = sharp(src);
      const [meta, stats] = await Promise.all([img.metadata(), img.stats()]);
      const { r, g, b } = stats.dominant;
      flyer = { w: meta.width ?? 0, h: meta.height ?? 0, color: `rgb(${r} ${g} ${b})` };
      counts.flyers++;
      // QR on the flyer -> action link; its purpose is guessed from the URL (no AI call per seed item).
      action = actionLink(await decodeQr(await readFile(src)));
      if (action) counts.qr++;
    }
  }
  const org = it.org?.trim() || null;
  const r = await upsertEvent({
    schoolSlug: "uapb",
    organization: org,
    title: it.title,
    description: it.description,
    location: it.location,
    startsAt: it.starts_at ? new Date(it.starts_at) : null,
    endsAt: it.ends_at ? new Date(it.ends_at) : null,
    category: categories.get(i) ?? null,
    imageUrl,
    source: "seed",
    sourceRef: it.source_url ?? `seed:${i}`,
    sourceUrl: it.source_url,
    details: { seeded_from: "public org posts", ...(flyer ? { flyer } : {}), ...(action ? { action } : {}) },
  });
  counts[r.status]++;
}

console.log("seed:", counts, `of ${items.length}`);
await pool.end();
