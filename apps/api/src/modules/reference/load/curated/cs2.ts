import { type CuratedGame, INTERMEDIARY_CATEGORY } from "./curated-game.js";

export const cs2: CuratedGame = {
  slug: "cs2",
  name: "Counter-Strike 2",
  assetCategories: [
    { id: "item", name: "Item", icon: "package" },
    { id: "account", name: "Account", icon: "user-round" },
    { id: "currency", name: "Currency", icon: "coins" },
    { id: "skin", name: "Skin", icon: "gem" },
    { id: "knife", name: "Knife", icon: "sword" },
    { id: "gloves", name: "Gloves", icon: "shirt" },
    { id: "sticker", name: "Sticker", icon: "ticket" },
    { id: "case", name: "Case", icon: "box" },
  ],
  serviceCategories: [
    { id: "rank", name: "Rank", icon: "crown" },
    { id: "farm", name: "Farm", icon: "sparkles" },
    { id: "coaching", name: "Coaching", icon: "book-open" },
    INTERMEDIARY_CATEGORY,
  ],
  currencies: [],
  services: [
    { id: "premier", name: "Premier", category: "Rank" },
    { id: "placement-matches", name: "Placement matches", category: "Rank" },
    { id: "competitive", name: "Competitive", category: "Rank" },
    { id: "wingman", name: "Wingman", category: "Rank" },
    { id: "faceit", name: "Faceit", category: "Rank" },
    { id: "armory-pass", name: "Armory Pass", category: "Farm" },
    { id: "service-medal", name: "Service Medal", category: "Farm" },
    { id: "coaching", name: "Coaching", category: "Coaching" },
  ],
};
