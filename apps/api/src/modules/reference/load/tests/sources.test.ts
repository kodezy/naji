import { describe, expect, it } from "vitest";

import { createSourceClient, type SourceAdapter } from "../source.js";
import { fetchOsrs } from "../sources/runescape-wiki.js";

function importFrom(adapter: SourceAdapter, answer: (url: URL) => unknown) {
  const fetch: typeof globalThis.fetch = async (input) => {
    const body = answer(new URL(String(input)));

    return body instanceof Response ? body : Response.json(body);
  };

  return adapter(createSourceClient({ fetch, wait: async () => undefined }));
}

describe("RuneScape price mapping", () => {
  it("keeps the id and name of each item and drops the rest", async () => {
    const catalog = await importFrom(fetchOsrs, () => [
      { examine: "An old amulet.", id: 10344, members: true, icon: "3rd Age amulet.png", name: "3rd Age amulet" },
      { examine: "A whip.", id: 4151, members: true, value: 120001, icon: "Abyssal whip.png", name: "Abyssal whip" },
    ]);

    expect(catalog).toEqual({
      items: [
        { sourceId: "10344", name: "3rd Age amulet", category: "Item" },
        { sourceId: "4151", name: "Abyssal whip", category: "Item" },
      ],
      servers: [],
    });
  });

  it("refuses an empty mapping", async () => {
    await expect(importFrom(fetchOsrs, () => [])).rejects.toThrow("Unexpected response");
  });
});
