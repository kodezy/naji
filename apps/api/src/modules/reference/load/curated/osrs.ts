import { REFERENCE_SOURCES } from "@naji/schemas";

import { ASSET_CATEGORIES, BOSS_CATEGORY, type CuratedGame, SERVICE_CATEGORIES } from "./curated-game.js";

export const osrs: CuratedGame = {
  slug: "osrs",
  name: "Old School RuneScape",
  sources: [REFERENCE_SOURCES.osrsWiki],
  assetCategories: ASSET_CATEGORIES,
  serviceCategories: [...SERVICE_CATEGORIES, BOSS_CATEGORY, { id: "minigame", name: "Minigame", icon: "ticket" }],
  currencies: [{ id: "gold", name: "Gold" }],
  services: [
    { id: "skill", name: "Skill", namePt: "Skill", category: "Skill" },
    { id: "quest", name: "Quest", namePt: "Quest", category: "Quest" },
    { id: "quest-cape", name: "Quest Cape", namePt: "Quest Cape", category: "Quest" },
    { id: "barrows-gloves", name: "Barrows Gloves", namePt: "Barrows Gloves", category: "Quest" },
    { id: "achievement-diary", name: "Achievement Diary", namePt: "Achievement Diary", category: "Quest" },
    { id: "boss", name: "Boss", namePt: "Boss", category: "Boss" },
    { id: "fire-cape", name: "Fire Cape", namePt: "Fire Cape", category: "Boss" },
    { id: "infernal-cape", name: "Infernal Cape", namePt: "Infernal Cape", category: "Boss" },
    { id: "dizanas-quiver", name: "Dizana's Quiver", namePt: "Dizana's Quiver", category: "Boss" },
    { id: "combat-achievements", name: "Combat Achievements", namePt: "Combat Achievements", category: "Boss" },
    { id: "corrupted-gauntlet", name: "Corrupted Gauntlet", namePt: "Corrupted Gauntlet", category: "Boss" },
    { id: "chambers-of-xeric", name: "Chambers of Xeric", namePt: "Chambers of Xeric", category: "Boss" },
    { id: "theatre-of-blood", name: "Theatre of Blood", namePt: "Theatre of Blood", category: "Boss" },
    { id: "tombs-of-amascut", name: "Tombs of Amascut", namePt: "Tombs of Amascut", category: "Boss" },
    { id: "minigame", name: "Minigame", namePt: "Minigame", category: "Minigame" },
  ],
};
