import { z } from "zod";

import { categoryIconSchema } from "./catalog.js";
import { idSchema, NAME_MAX_LENGTH, textSchema } from "./common.js";

export const REFERENCE_SEARCH_MIN_LENGTH = 2;
export const REFERENCE_SEARCH_LIMIT = 20;

export const REFERENCE_SOURCES = {
  tibiaWiki: { name: "TibiaWiki", url: "https://tibia.fandom.com" },
  tibiaData: { name: "TibiaData", url: "https://tibiadata.com" },
  osrsWiki: { name: "Old School RuneScape Wiki", url: "https://oldschool.runescape.wiki" },
  runescapeWiki: { name: "RuneScape Wiki", url: "https://runescape.wiki" },
  csgoApi: { name: "CSGO-API", url: "https://github.com/ByMykel/CSGO-API" },
  albionData: { name: "ao-bin-dumps", url: "https://github.com/ao-data/ao-bin-dumps" },
} as const;

export const referenceNamesSchema = z.object({ "en-US": z.string(), "pt-BR": z.string().nullable() });

export const referenceSourceSchema = z.object({ name: z.string(), url: z.url() });

export const referenceGameSchema = z.object({
  id: z.string(),
  slug: z.string(),
  names: referenceNamesSchema,
  sources: z.array(referenceSourceSchema),
  itemCount: z.int().nonnegative(),
  serverCount: z.int().nonnegative(),
});

export const referenceServerSchema = z.object({ id: z.string(), name: z.string() });

export const referenceCategoryRefSchema = z.object({ id: z.string(), name: z.string(), icon: categoryIconSchema });

export const referenceServiceSchema = z.object({
  id: z.string(),
  names: referenceNamesSchema,
  category: referenceCategoryRefSchema,
});

export const referenceItemSchema = z.object({
  id: z.string(),
  names: referenceNamesSchema,
  category: referenceCategoryRefSchema,
});

export const referenceItemsQuerySchema = z.object({
  q: textSchema.trim().min(REFERENCE_SEARCH_MIN_LENGTH).max(NAME_MAX_LENGTH),
});

export const searchReferenceInputSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("games") }),
  z.object({ kind: z.literal("servers"), gameId: idSchema }),
  z.object({ kind: z.literal("services"), gameId: idSchema }),
  z.object({ kind: z.literal("items"), gameId: idSchema, q: referenceItemsQuerySchema.shape.q }),
]);

export const referenceEntrySchema = z.union([
  referenceGameSchema,
  referenceItemSchema,
  referenceServiceSchema,
  referenceServerSchema,
]);

export type ReferenceNames = z.infer<typeof referenceNamesSchema>;
export type ReferenceSource = z.infer<typeof referenceSourceSchema>;
export type ReferenceGame = z.infer<typeof referenceGameSchema>;
export type ReferenceServer = z.infer<typeof referenceServerSchema>;
export type ReferenceCategoryRef = z.infer<typeof referenceCategoryRefSchema>;
export type ReferenceService = z.infer<typeof referenceServiceSchema>;
export type ReferenceItem = z.infer<typeof referenceItemSchema>;
export type ReferenceItemsQuery = z.infer<typeof referenceItemsQuerySchema>;
export type SearchReferenceInput = z.infer<typeof searchReferenceInputSchema>;
export type MatchRank = 0 | 1 | 2 | 3;

export function foldSearchText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function matchRank(name: string, typed: string): MatchRank | null {
  const haystack = foldSearchText(name);
  const needle = foldSearchText(typed);

  if (!needle) {
    return null;
  }

  if (haystack === needle) {
    return 0;
  }

  if (haystack.startsWith(needle)) {
    return 1;
  }

  if (` ${haystack}`.includes(` ${needle}`)) {
    return 2;
  }

  return needle.split(" ").every((word) => haystack.includes(word)) ? 3 : null;
}
