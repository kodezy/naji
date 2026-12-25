import { NAME_MAX_LENGTH, REFERENCE_SOURCES } from "@naji/schemas";
import { describe, expect, it } from "vitest";

import { LOADABLE_GAMES } from "../games.js";

const KNOWN_SOURCES: readonly unknown[] = Object.values(REFERENCE_SOURCES);

describe.each(LOADABLE_GAMES.map(({ curated }) => [curated.slug, curated] as const))(
  "curated data of %s",
  (_, game) => {
    it("credits only sources in the shared list", () => {
      expect(game.sources.length).toBeGreaterThan(0);
      expect(game.sources.filter((source) => !KNOWN_SOURCES.includes(source))).toEqual([]);
    });

    it("offers services with both names in a category that exists", () => {
      const categories = game.serviceCategories.map(({ name }) => name);

      expect(game.services.length).toBeGreaterThan(0);
      expect(
        game.services.filter(
          ({ name, namePt, category }) => !name.trim() || !namePt.trim() || !categories.includes(category),
        ),
      ).toEqual([]);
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
