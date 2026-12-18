// Event categories (hanging hero + category pill). Not per-school.
export const CATEGORIES = [
  { id: "homecoming", label: "Homecoming" },
  { id: "sports", label: "Sports" },
  { id: "greek_life", label: "Greek life" },
  { id: "career", label: "Career" },
  { id: "academic", label: "Academic" },
  { id: "study", label: "Study" },
  { id: "worship", label: "Worship" },
  { id: "parties", label: "Parties" },
  { id: "concerts", label: "Concerts" },
  { id: "arts", label: "Arts" },
  { id: "community", label: "Community" },
  { id: "campus_life", label: "Campus life" },
] as const;
export type CategoryId = (typeof CATEGORIES)[number]["id"];
export const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as [CategoryId, ...CategoryId[]];
export const categoryLabel = (id: string | null | undefined) =>
  CATEGORIES.find((c) => c.id === id)?.label ?? null;
