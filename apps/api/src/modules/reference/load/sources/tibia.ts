import { z } from "zod";

import type { ImportedAsset, ImportedServer, SourceAdapter, SourceClient } from "../source.js";

const WIKI_API_URL = "https://tibia.fandom.com/api.php";
const WORLDS_URL = "https://api.tibiadata.com/v5/worlds";

const CATEGORY_QUERY = {
  action: "query",
  list: "categorymembers",
  cmtitle: "Category:Marketable Items",
  cmtype: "page",
  cmnamespace: "0",
  cmlimit: "500",
  format: "json",
  formatversion: "2",
};

const pageSchema = z.object({
  continue: z.object({ cmcontinue: z.string() }).optional(),
  query: z.object({ categorymembers: z.array(z.object({ pageid: z.int().positive(), title: z.string() })).min(1) }),
});

const worldsSchema = z.object({
  worlds: z.object({ regular_worlds: z.array(z.object({ name: z.string() })).min(1) }),
});

export const fetchTibia: SourceAdapter = async (client) => ({
  assets: await fetchMarketableItems(client),
  servers: await fetchWorlds(client),
});

async function fetchMarketableItems(client: SourceClient): Promise<ImportedAsset[]> {
  const items: ImportedAsset[] = [];
  let cursor: string | undefined;

  do {
    const parameters = new URLSearchParams({ ...CATEGORY_QUERY, ...(cursor ? { cmcontinue: cursor } : {}) });
    const page = await client.getJson(`${WIKI_API_URL}?${parameters}`, pageSchema);

    for (const { pageid, title } of page.query.categorymembers) {
      items.push({ sourceId: String(pageid), name: title, category: "Item" });
    }

    cursor = page.continue?.cmcontinue;
  } while (cursor);

  return items;
}

async function fetchWorlds(client: SourceClient): Promise<ImportedServer[]> {
  const { worlds } = await client.getJson(WORLDS_URL, worldsSchema);

  return worlds.regular_worlds.map(({ name }) => ({ sourceId: name, name }));
}
