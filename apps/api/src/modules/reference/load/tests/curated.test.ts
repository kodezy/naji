import { NAME_MAX_LENGTH } from "@naji/schemas";
import { describe, expect, it } from "vitest";

import { LOADABLE_GAMES } from "../games.js";

const SERVICE_CATEGORY_NAMES = {
  cs2: ["Rank", "Farm", "Coaching", "Intermediary"],
  albion: ["Fame", "Gathering", "Intermediary"],
  osrs: ["Skill", "Quest", "Boss", "Minigame", "Intermediary"],
  rs3: ["Skill", "Quest", "Boss", "Intermediary"],
  tibia: ["Level", "Quest", "Skill", "Intermediary", "Boss", "Hunt"],
};

describe.each(LOADABLE_GAMES.map(({ curated }) => [curated.slug, curated] as const))(
  "curated data of %s",
  (_, game) => {
    it("offers services with a name in a category that exists", () => {
      const categories = game.serviceCategories.map(({ name }) => name);

      expect(game.services.length).toBeGreaterThan(0);
      expect(game.services.filter(({ name, category }) => !name.trim() || !categories.includes(category))).toEqual([]);
    });

    it("has the asset categories every game starts with", () => {
      expect(game.assetCategories.map(({ name }) => name)).toEqual(expect.arrayContaining(["Item", "Currency"]));
    });

    it("repeats no id or name and stays within the name limit", () => {
      const lists = [
        game.assetCategories,
        game.serviceCategories,
        game.currencies,
        game.services,
        game.servers?.entries ?? [],
      ];

      for (const list of lists) {
        expect(new Set(list.map(({ id }) => id)).size).toBe(list.length);
        expect(new Set(list.map(({ name }) => name.toLowerCase())).size).toBe(list.length);
        expect(list.filter(({ name }) => name.length > NAME_MAX_LENGTH)).toEqual([]);
      }
    });

    it("records the origin of its servers", () => {
      if (!game.servers) {
        return;
      }

      expect(game.servers.source).toMatch(/^https:\/\//);
      expect(game.servers.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(game.servers.entries.length).toBeGreaterThan(0);
    });
  },
);

it("offers in each game only the service categories that exist in it", () => {
  const names = Object.fromEntries(
    LOADABLE_GAMES.map(({ curated }) => [curated.slug, curated.serviceCategories.map(({ name }) => name)]),
  );

  expect(names).toEqual(SERVICE_CATEGORY_NAMES);
});
