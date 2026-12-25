import type { PrismaClient } from "@naji/database";

import { toSearchText } from "../../src/modules/reference/search-text.js";

type Entry = string | { name: string; namePt?: string; category?: string; retired?: boolean };

type ReferenceGameSeed = {
  slug?: string;
  name?: string;
  active?: boolean;
  loaded?: boolean;
  servers?: Entry[];
  items?: Entry[];
  services?: Entry[];
};

const ASSET_CATEGORIES = [
  { name: "Item", icon: "package" },
  { name: "Character", icon: "user-round" },
  { name: "Currency", icon: "coins" },
];

const SERVICE_CATEGORIES = [
  { name: "Level", icon: "trending-up" },
  { name: "Quest", icon: "scroll-text" },
  { name: "Boss", icon: "skull" },
];

const RETIRED_AT = new Date("2026-12-01T00:00:00.000Z");

export type ReferenceSeed = Awaited<ReturnType<typeof insertReferenceGame>>;

export async function insertReferenceGame(prisma: PrismaClient, seed: ReferenceGameSeed = {}) {
  const { slug = "tibia", name = "Tibia", active = true, loaded = true } = seed;
  const game = await prisma.referenceGame.create({
    data: {
      slug,
      name,
      active,
      loadedAt: loaded ? new Date("2026-12-20T00:00:00.000Z") : null,
      sources: [{ name: "TibiaWiki", url: "https://tibia.fandom.com" }],
    },
  });
  const categories = await prisma.referenceCategory.createManyAndReturn({
    data: [
      ...ASSET_CATEGORIES.map((category) => ({ ...category, kind: "ASSET" as const })),
      ...SERVICE_CATEGORIES.map((category) => ({ ...category, kind: "SERVICE" as const })),
    ].map((category) => ({ ...category, gameId: game.id, sourceId: `curated:${category.name}` })),
  });
  const categoryId = (kind: "ASSET" | "SERVICE", category: string) =>
    categories.find((row) => row.kind === kind && row.name === category)?.id ?? "";
  const rows = (entries: Entry[] = []) =>
    entries.map(toEntry).map((entry, index) => ({
      gameId: game.id,
      sourceId: String(index + 1),
      name: entry.name,
      retiredAt: entry.retired ? RETIRED_AT : null,
      namePt: entry.namePt ?? null,
      category: entry.category,
    }));
  const servers = await prisma.referenceServer.createManyAndReturn({
    data: rows(seed.servers).map(({ namePt: _, category: __, ...row }) => row),
  });
  const items = await prisma.referenceItem.createManyAndReturn({
    data: rows(seed.items).map(({ category = "Item", ...row }) => ({
      ...row,
      categoryId: categoryId("ASSET", category),
      searchText: toSearchText(row.name, row.namePt),
    })),
  });
  const services = await prisma.referenceService.createManyAndReturn({
    data: rows(seed.services).map(({ category = "Quest", ...row }) => ({
      ...row,
      categoryId: categoryId("SERVICE", category),
    })),
  });
  const idOf = (entries: { id: string; name: string }[]) => (entry: string) =>
    entries.find((row) => row.name === entry)?.id ?? "";

  return {
    id: game.id,
    serverId: idOf(servers),
    itemId: idOf(items),
    serviceId: idOf(services),
    categoryId,
  };
}

function toEntry(entry: Entry) {
  return typeof entry === "string" ? { name: entry } : entry;
}
