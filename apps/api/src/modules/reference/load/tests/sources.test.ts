import { describe, expect, it } from "vitest";

import { createSourceClient, type SourceAdapter } from "../source.js";
import { fetchAlbion } from "../sources/albion.js";
import { fetchCs2 } from "../sources/csgo-api.js";
import { fetchOsrs, fetchRs3 } from "../sources/runescape-wiki.js";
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

  it("reads RuneScape 3 from its own mapping", async () => {
    const catalog = await importFrom(fetchRs3, (url) =>
      url.pathname === "/api/v2/rs/mapping" ? [{ id: 50109, name: "'Ancient gizmos' blueprint", limit: 2 }] : [],
    );

    expect(catalog.items).toEqual([{ sourceId: "50109", name: "'Ancient gizmos' blueprint", category: "Item" }]);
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

describe("Counter-Strike 2 source", () => {
  const FILES: Record<string, unknown[]> = {
    skins_not_grouped: [
      {
        market_hash_name: "AK-47 | Redline (Field-Tested)",
        category: { name: "Rifles" },
        wear: { name: "Field-Tested" },
      },
      { market_hash_name: "★ Bayonet | Doppler (Factory New)", category: { name: "Knives" }, phase: "Phase 1" },
      { market_hash_name: "★ Bayonet | Doppler (Factory New)", category: { name: "Knives" }, phase: "Phase 2" },
      { market_hash_name: "★ Hand Wraps | Spruce DDPAT (Factory New)", category: { name: "Gloves" } },
      { market_hash_name: null, category: { name: "Pistols" } },
    ],
    stickers: [{ market_hash_name: "Sticker | Lucky 13", type: "Other" }],
    crates: [
      { market_hash_name: "Gamma Case", type: "Case" },
      { market_hash_name: "Sticker Capsule", type: "Sticker Capsule" },
      { market_hash_name: "Gift Package", type: null },
    ],
  };

  it("keeps one entry per market name, in the category of its kind", async () => {
    const { items } = await importFrom(
      fetchCs2,
      (url) => FILES[url.pathname.split("/").at(-1)?.replace(".json", "") ?? ""] ?? [{ market_hash_name: null }],
    );

    expect(items.map(({ name, category }) => [name, category])).toEqual([
      ["AK-47 | Redline (Field-Tested)", "Skin"],
      ["★ Bayonet | Doppler (Factory New)", "Knife"],
      ["★ Hand Wraps | Spruce DDPAT (Factory New)", "Gloves"],
      ["Sticker | Lucky 13", "Sticker"],
      ["Gamma Case", "Case"],
      ["Sticker Capsule", "Item"],
      ["Gift Package", "Item"],
    ]);
    expect(items.every(({ sourceId, name }) => sourceId === name)).toBe(true);
  });
});

describe("Albion source", () => {
  it("adds tier and enchantment to both names and skips unnamed items", async () => {
    const { items } = await importFrom(fetchAlbion, () => [
      { UniqueName: "T5_ORE", LocalizedNames: { "EN-US": "Titanium Ore", "PT-BR": "Minério de Titânio" }, Index: "1" },
      { UniqueName: "T4_POTION_HEAL@1", LocalizedNames: { "EN-US": "Healing Potion", "PT-BR": "Poção de Cura" } },
      { UniqueName: "UNIQUE_HIDEOUT", LocalizedNames: { "EN-US": "Hideout Construction Kit" } },
      { UniqueName: "T1_HIDDEN", LocalizedNames: null },
    ]);

    expect(items).toEqual([
      { sourceId: "T5_ORE", name: "Titanium Ore T5", namePt: "Minério de Titânio T5", category: "Item" },
      { sourceId: "T4_POTION_HEAL@1", name: "Healing Potion T4.1", namePt: "Poção de Cura T4.1", category: "Item" },
      { sourceId: "UNIQUE_HIDEOUT", name: "Hideout Construction Kit", category: "Item" },
    ]);
  });
});
