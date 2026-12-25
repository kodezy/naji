import { ASSET_CATEGORIES, BOSS_CATEGORY, type CuratedGame, SERVICE_CATEGORIES } from "./curated-game.js";

export const rs3: CuratedGame = {
  slug: "rs3",
  name: "RuneScape 3",
  assetCategories: ASSET_CATEGORIES,
  serviceCategories: [...SERVICE_CATEGORIES, BOSS_CATEGORY],
  currencies: [{ id: "gold", name: "Gold" }],
  services: [
    { id: "skill", name: "Skill", category: "Skill" },
    { id: "quest", name: "Quest", category: "Quest" },
    { id: "quest-cape", name: "Quest Cape", category: "Quest" },
    { id: "boss", name: "Boss", category: "Boss" },
    { id: "reaper-task", name: "Reaper Task", category: "Boss" },
    { id: "fire-cape", name: "Fire Cape", category: "Boss" },
    { id: "kiln-cape", name: "Kiln Cape", category: "Boss" },
    { id: "zuk", name: "Zuk", category: "Boss" },
  ],
};
