import { ASSET_CATEGORIES, BOSS_CATEGORY, type CuratedGame, SERVICE_CATEGORIES } from "./curated-game.js";

export const tibia: CuratedGame = {
  slug: "tibia",
  name: "Tibia",
  assetCategories: ASSET_CATEGORIES,
  serviceCategories: [...SERVICE_CATEGORIES, BOSS_CATEGORY, { id: "hunt", name: "Hunt", icon: "swords" }],
  currencies: [
    { id: "gold-coin", name: "Gold Coin" },
    { id: "tibia-coins", name: "Tibia Coins" },
  ],
  services: [
    { id: "hunt", name: "Hunt", category: "Hunt" },
    { id: "bestiary", name: "Bestiary (charm points)", category: "Hunt" },
    { id: "skill", name: "Skill", category: "Skill" },
    { id: "quest", name: "Quest", category: "Quest" },
    { id: "soul-war", name: "Soul War", category: "Quest" },
    { id: "rotten-blood", name: "Rotten Blood", category: "Quest" },
    { id: "primal-ordeal", name: "Primal Ordeal", category: "Quest" },
    { id: "boss", name: "Boss", category: "Boss" },
  ],
};
