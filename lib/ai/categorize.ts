// Assign each event one category from config/categories.ts, in ONE batched model call.
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";
import { CATEGORY_IDS, type CategoryId } from "@/config/categories";

const Result = z.object({
  items: z.array(z.object({ index: z.number().int(), category: z.enum(CATEGORY_IDS) })),
});

export async function categorizeBatch(events: { title: string; org: string; description: string | null }[]) {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  const list = events.map((e, i) => `${i}. ${e.title} | host: ${e.org} | ${e.description ?? ""}`.slice(0, 300)).join("\n");
  const res = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL || "gemini-3.8-flash",
    contents: [{ role: "user", parts: [{ text: `Categorize each campus event. Pick exactly one category per index.\n\n${list}` }] }],
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: z.toJSONSchema(Result, { target: "draft-7" }),
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });
  const parsed = Result.parse(JSON.parse(res.text ?? "{}"));
  const out = new Map<number, CategoryId>();
  for (const it of parsed.items) out.set(it.index, it.category);
  return out;
}
