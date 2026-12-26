import { z } from "zod";

import type { SourceAdapter } from "../source.js";

const API_URL = "https://prices.runescape.wiki/api";

const mappingSchema = z.array(z.object({ id: z.int().nonnegative(), name: z.string() })).min(1);

export const fetchOsrs = priceMapping(`${API_URL}/v1/osrs/mapping`);
export const fetchRs3 = priceMapping(`${API_URL}/v2/rs/mapping`);

function priceMapping(url: string): SourceAdapter {
  return async (client) => {
    const items = await client.getJson(url, mappingSchema);

    return { assets: items.map(({ id, name }) => ({ sourceId: String(id), name, category: "Item" })), servers: [] };
  };
}
