import {
  ASSET_CATEGORIES,
  BOSS_CATEGORY,
  type CuratedGame,
  INTERMEDIARY_CATEGORY,
  QUEST_CATEGORY,
  SKILL_CATEGORY,
} from "./curated-game.js";

export const rs3: CuratedGame = {
  slug: "rs3",
  name: "RuneScape 3",
  assetCategories: ASSET_CATEGORIES,
  serviceCategories: [SKILL_CATEGORY, QUEST_CATEGORY, BOSS_CATEGORY, INTERMEDIARY_CATEGORY],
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
