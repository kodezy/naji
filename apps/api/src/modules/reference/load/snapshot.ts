import { NAME_MAX_LENGTH, textSchema } from "@naji/schemas";
import { z } from "zod";

import { CURRENCY_CATEGORY } from "../currency-category.js";
import { toSearchText } from "../search-text.js";
import type { CuratedGame } from "./curated/curated-game.js";
import type { ImportedCatalog } from "./source.js";

export const CURATED_PREFIX = "curated:";

export type CategoryKind = "ASSET" | "SERVICE";
export type SnapshotCategory = { kind: CategoryKind; sourceId: string; name: string; icon: string };
export type SnapshotItem = {
  sourceId: string;
  name: string;
  namePt: string | null;
  searchText: string;
  category: string;
};
export type SnapshotServer = { sourceId: string; name: string };
export type SnapshotService = { sourceId: string; name: string; namePt: string | null; category: string };

export type Skipped = { name: string; reason: "too long" | "repeated" };

export type Snapshot = {
  categories: SnapshotCategory[];
  items: SnapshotItem[];
  servers: SnapshotServer[];
  services: SnapshotService[];
  skipped: Skipped[];
};

type Entry = { sourceId: string; name: string; namePt?: string | null };

const sourceOrder = new Intl.Collator("en", { numeric: true });

const entryNameSchema = textSchema.trim().min(1);

const importedSchema = z.object({
  items: z
    .array(
      z.object({
        sourceId: z.string().min(1),
        name: entryNameSchema,
        namePt: entryNameSchema.optional(),
        category: z.string(),
      }),
    )
    .min(1, "The source returned no items"),
  servers: z.array(z.object({ sourceId: z.string().min(1), name: entryNameSchema })),
});

export function toSnapshot(curated: CuratedGame, imported: ImportedCatalog): Snapshot {
  const { items, servers } = importedSchema.parse(imported);
  const currencies = curated.currencies.map(({ id, name, namePt }) => ({
    sourceId: curatedId(id),
    name,
    namePt,
    category: CURRENCY_CATEGORY,
  }));
  const curatedServers = (curated.servers?.entries ?? []).map(({ id, name }) => ({ sourceId: curatedId(id), name }));
  const keptItems = keepUnique(currencies, items);
  const keptServers = keepUnique(curatedServers, servers);

  return {
    categories: [
      ...curated.assetCategories.map((category) => ({ ...category, kind: "ASSET" as const })),
      ...curated.serviceCategories.map((category) => ({ ...category, kind: "SERVICE" as const })),
    ].map(({ id, name, icon, kind }) => ({ kind, sourceId: curatedId(id), name, icon })),
    items: keptItems.entries.map(({ sourceId, name, namePt = null, category }) => ({
      sourceId,
      name,
      namePt,
      searchText: toSearchText(name, namePt),
      category,
    })),
    servers: keptServers.entries,
    services: curated.services.map(({ id, name, namePt, category }) => ({
      sourceId: curatedId(id),
      name,
      namePt,
      category,
    })),
    skipped: [...keptItems.skipped, ...keptServers.skipped],
  };
}

function curatedId(id: string): string {
  return `${CURATED_PREFIX}${id}`;
}

function keepUnique<T extends Entry>(curated: T[], imported: T[]): { entries: T[]; skipped: Skipped[] } {
  const names = new Set<string>();
  const sourceIds = new Set<string>();
  const entries: T[] = [];
  const skipped: Skipped[] = [];

  for (const entry of [...curated, ...imported.toSorted((a, b) => sourceOrder.compare(a.sourceId, b.sourceId))]) {
    const key = entry.name.toLowerCase();

    if (Math.max(entry.name.length, entry.namePt?.length ?? 0) > NAME_MAX_LENGTH) {
      skipped.push({ name: entry.name, reason: "too long" });
    } else if (names.has(key)) {
      skipped.push({ name: entry.name, reason: "repeated" });
    } else if (sourceIds.has(entry.sourceId)) {
      throw new Error(`The source uses the id ${entry.sourceId} for more than one name`);
    } else {
      names.add(key);
      sourceIds.add(entry.sourceId);
      entries.push(entry);
    }
  }

  return { entries, skipped };
}
