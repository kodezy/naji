import { z } from "zod";

import { categoryIconSchema } from "./catalog.js";
import { idSchema, NAME_MAX_LENGTH, textSchema } from "./common.js";

export const REFERENCE_SEARCH_MIN_LENGTH = 2;
export const REFERENCE_SEARCH_LIMIT = 20;

export const referenceGameSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
});

export const referenceServerSchema = z.object({ id: z.string(), name: z.string() });

export const referenceCategoryRefSchema = z.object({ id: z.string(), name: z.string(), icon: categoryIconSchema });

export const referenceServiceSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: referenceCategoryRefSchema,
});

export const referenceAssetSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: referenceCategoryRefSchema,
});

export const referenceAssetsQuerySchema = z.object({
  q: textSchema.trim().min(REFERENCE_SEARCH_MIN_LENGTH).max(NAME_MAX_LENGTH),
});

export const searchReferenceInputSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("games") }),
  z.object({ kind: z.literal("servers"), gameId: idSchema }),
  z.object({ kind: z.literal("services"), gameId: idSchema }),
  z.object({ kind: z.literal("assets"), gameId: idSchema, q: referenceAssetsQuerySchema.shape.q }),
]);

export const referenceEntrySchema = z.union([
  referenceGameSchema,
  referenceAssetSchema,
  referenceServiceSchema,
  referenceServerSchema,
]);

export type ReferenceGame = z.infer<typeof referenceGameSchema>;
export type ReferenceServer = z.infer<typeof referenceServerSchema>;
export type ReferenceCategoryRef = z.infer<typeof referenceCategoryRefSchema>;
export type ReferenceService = z.infer<typeof referenceServiceSchema>;
export type ReferenceAsset = z.infer<typeof referenceAssetSchema>;
export type ReferenceAssetsQuery = z.infer<typeof referenceAssetsQuerySchema>;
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
