import { describe, expect, it } from "vitest";

import { createSourceClient, type SourceAdapter } from "../source.js";
import { fetchOsrs } from "../sources/runescape-wiki.js";
import { fetchTibia } from "../sources/tibia.js";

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

describe("Tibia sources", () => {
  const WORLDS = {
    worlds: {
      players_online: 21645,
      regular_worlds: [
        { name: "Antica", status: "online", location: "Europe", pvp_type: "Open PvP" },
        { name: "Belobra", status: "online", location: "South America", pvp_type: "Optional PvP" },
      ],
    },
  };
  const FIRST_PAGE = {
    batchcomplete: true,
    continue: { cmcontinue: "page|41424f|94670", continue: "-||" },
    query: { categorymembers: [{ pageid: 96948, ns: 0, title: "25 Years Backpack" }] },
  };
  const LAST_PAGE = {
    batchcomplete: true,
    query: { categorymembers: [{ pageid: 64912, ns: 0, title: "Abacus (Replica)" }] },
  };

  it("follows every page of the category and lists the worlds", async () => {
    const catalog = await importFrom(fetchTibia, (url) => {
      if (url.hostname === "api.tibiadata.com") {
        return WORLDS;
      }

      return url.searchParams.get("cmcontinue") === "page|41424f|94670" ? LAST_PAGE : FIRST_PAGE;
    });

    expect(catalog).toEqual({
      items: [
        { sourceId: "96948", name: "25 Years Backpack", category: "Item" },
        { sourceId: "64912", name: "Abacus (Replica)", category: "Item" },
      ],
      servers: [
        { sourceId: "Antica", name: "Antica" },
        { sourceId: "Belobra", name: "Belobra" },
      ],
    });
  });

  it.each([
    ["a later page", (url: URL) => url.searchParams.has("cmcontinue")],
    ["the list of worlds", (url: URL) => url.hostname === "api.tibiadata.com"],
  ])("fails as a whole when %s fails", async (_case, fails) => {
    const answer = (url: URL) => {
      if (fails(url)) {
        return new Response("", { status: 500 });
      }

      return url.hostname === "api.tibiadata.com"
        ? WORLDS
        : url.searchParams.has("cmcontinue")
          ? LAST_PAGE
          : FIRST_PAGE;
    };

    await expect(importFrom(fetchTibia, answer)).rejects.toThrow("HTTP 500");
  });
});
