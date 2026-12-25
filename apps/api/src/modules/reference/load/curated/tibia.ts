import { REFERENCE_SOURCES } from "@naji/schemas";

import { ASSET_CATEGORIES, BOSS_CATEGORY, type CuratedGame, SERVICE_CATEGORIES } from "./curated-game.js";

export const tibia: CuratedGame = {
  slug: "tibia",
  name: "Tibia",
  sources: [REFERENCE_SOURCES.tibiaWiki, REFERENCE_SOURCES.tibiaData],
  assetCategories: ASSET_CATEGORIES,
  serviceCategories: [...SERVICE_CATEGORIES, BOSS_CATEGORY, { id: "hunt", name: "Hunt", icon: "swords" }],
  currencies: [
    { id: "gold-coin", name: "Gold Coin" },
    { id: "tibia-coins", name: "Tibia Coins" },
  ],
  services: [
    { id: "hunt", name: "Hunt", namePt: "Hunt", category: "Hunt" },
    { id: "bestiary", name: "Bestiary (charm points)", namePt: "Bestiário (charm points)", category: "Hunt" },
    { id: "skill", name: "Skill", namePt: "Skill", category: "Skill" },
    { id: "quest", name: "Quest", namePt: "Quest", category: "Quest" },
    { id: "soul-war", name: "Soul War", namePt: "Soul War", category: "Quest" },
    { id: "rotten-blood", name: "Rotten Blood", namePt: "Rotten Blood", category: "Quest" },
    { id: "primal-ordeal", name: "Primal Ordeal", namePt: "Primal Ordeal", category: "Quest" },
    { id: "boss", name: "Boss", namePt: "Boss", category: "Boss" },
  ],
};
