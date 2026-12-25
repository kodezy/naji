import { ASSET_CATEGORIES, BOSS_CATEGORY, type CuratedGame, SERVICE_CATEGORIES } from "./curated-game.js";

export const osrs: CuratedGame = {
  slug: "osrs",
  name: "Old School RuneScape",
  assetCategories: ASSET_CATEGORIES,
  serviceCategories: [...SERVICE_CATEGORIES, BOSS_CATEGORY, { id: "minigame", name: "Minigame", icon: "ticket" }],
  currencies: [{ id: "gold", name: "Gold" }],
  services: [
    { id: "skill", name: "Skill", category: "Skill" },
    { id: "quest", name: "Quest", category: "Quest" },
    { id: "quest-cape", name: "Quest Cape", category: "Quest" },
    { id: "barrows-gloves", name: "Barrows Gloves", category: "Quest" },
    { id: "achievement-diary", name: "Achievement Diary", category: "Quest" },
    { id: "boss", name: "Boss", category: "Boss" },
    { id: "fire-cape", name: "Fire Cape", category: "Boss" },
    { id: "infernal-cape", name: "Infernal Cape", category: "Boss" },
    { id: "dizanas-quiver", name: "Dizana's Quiver", category: "Boss" },
    { id: "combat-achievements", name: "Combat Achievements", category: "Boss" },
    { id: "corrupted-gauntlet", name: "Corrupted Gauntlet", category: "Boss" },
    { id: "chambers-of-xeric", name: "Chambers of Xeric", category: "Boss" },
    { id: "theatre-of-blood", name: "Theatre of Blood", category: "Boss" },
    { id: "tombs-of-amascut", name: "Tombs of Amascut", category: "Boss" },
    { id: "minigame", name: "Minigame", category: "Minigame" },
  ],
};
