import { z } from "zod";

import type { ImportedAsset, SourceAdapter, SourceClient } from "../source.js";

const API_URL = "https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api/en";

const FILES = [
  "skins_not_grouped",
  "stickers",
  "crates",
  "agents",
  "collectibles",
  "graffiti",
  "highlights",
  "keychains",
  "keys",
  "music_kits",
  "patches",
  "sticker_slabs",
] as const;

const entriesSchema = z
  .array(
    z.object({
      market_hash_name: z.string().nullish(),
      type: z.string().nullish(),
      category: z.object({ name: z.string().nullish() }).nullish(),
    }),
  )
  .min(1);

type File = (typeof FILES)[number];
type Entry = z.infer<typeof entriesSchema>[number];

export const fetchCs2: SourceAdapter = async (client) => {
  const assetsByName = new Map<string, ImportedAsset>();

  for (const file of FILES) {
    for (const asset of await fetchFile(client, file)) {
      if (!assetsByName.has(asset.sourceId)) {
        assetsByName.set(asset.sourceId, asset);
      }
    }
  }

  return { assets: [...assetsByName.values()], servers: [] };
};

async function fetchFile(client: SourceClient, file: File): Promise<ImportedAsset[]> {
  const entries = await client.getJson(`${API_URL}/${file}.json`, entriesSchema);

  return entries.flatMap((entry) => {
    const name = entry.market_hash_name;

    return name ? [{ sourceId: name, name, category: categoryOf(file, entry) }] : [];
  });
}

function categoryOf(file: File, { type, category }: Entry): string {
  switch (file) {
    case "skins_not_grouped":
      return category?.name === "Knives" ? "Knife" : category?.name === "Gloves" ? "Gloves" : "Skin";
    case "stickers":
      return "Sticker";
    case "crates":
      return type === "Case" ? "Case" : "Item";
    default:
      return "Item";
  }
}
