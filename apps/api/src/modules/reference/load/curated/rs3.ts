import { REFERENCE_SOURCES } from "@naji/schemas";

import { ASSET_CATEGORIES, BOSS_CATEGORY, type CuratedGame, SERVICE_CATEGORIES } from "./curated-game.js";

export const rs3: CuratedGame = {
  slug: "rs3",
  name: "RuneScape 3",
  sources: [REFERENCE_SOURCES.runescapeWiki],
  assetCategories: ASSET_CATEGORIES,
  serviceCategories: [...SERVICE_CATEGORIES, BOSS_CATEGORY],
  currencies: [{ id: "gold", name: "Gold" }],
  services: [
    { id: "skill", name: "Skill", namePt: "Skill", category: "Skill" },
    { id: "quest", name: "Quest", namePt: "Quest", category: "Quest" },
    { id: "quest-cape", name: "Quest Cape", namePt: "Quest Cape", category: "Quest" },
    { id: "boss", name: "Boss", namePt: "Boss", category: "Boss" },
    { id: "reaper-task", name: "Reaper Task", namePt: "Reaper Task", category: "Boss" },
    { id: "fire-cape", name: "Fire Cape", namePt: "Fire Cape", category: "Boss" },
    { id: "kiln-cape", name: "Kiln Cape", namePt: "Kiln Cape", category: "Boss" },
    { id: "zuk", name: "Zuk", namePt: "Zuk", category: "Boss" },
  ],
};
