import { z } from "zod";

import type { SourceAdapter } from "../source.js";

const ITEMS_URL = "https://raw.githubusercontent.com/ao-data/ao-bin-dumps/master/formatted/items.json";

const itemsSchema = z
  .array(
    z.object({
      UniqueName: z.string(),
      LocalizedNames: z.object({ "EN-US": z.string().optional() }).nullish(),
    }),
  )
  .min(1);

export const fetchAlbion: SourceAdapter = async (client) => {
  const items = await client.getJson(ITEMS_URL, itemsSchema);

  return {
    assets: items.flatMap(({ UniqueName, LocalizedNames }) => {
      const name = LocalizedNames?.["EN-US"];
      const suffix = tierSuffix(UniqueName);

      return name
        ? [
            {
              sourceId: UniqueName,
              name: `${name}${suffix}`,
              category: "Item",
            },
          ]
        : [];
    }),
    servers: [],
  };
};

function tierSuffix(uniqueName: string): string {
  const { tier, enchantment } = uniqueName.match(/^T(?<tier>\d)_.*?(?:@(?<enchantment>\d))?$/)?.groups ?? {};

  if (!tier) {
    return "";
  }

  return enchantment ? ` T${tier}.${enchantment}` : ` T${tier}`;
}
