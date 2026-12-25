import { REFERENCE_SOURCES } from "@naji/schemas";

import { type CuratedGame, SERVICE_CATEGORIES } from "./curated-game.js";

export const cs2: CuratedGame = {
  slug: "cs2",
  name: "Counter-Strike 2",
  sources: [REFERENCE_SOURCES.csgoApi],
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
  serviceCategories: [...SERVICE_CATEGORIES, { id: "rank", name: "Rank", icon: "crown" }],
  currencies: [],
  services: [
    { id: "premier", name: "Premier", namePt: "Premier", category: "Rank" },
    { id: "placement-matches", name: "Placement matches", namePt: "Partidas de colocação", category: "Rank" },
    { id: "competitive", name: "Competitive", namePt: "Competitivo", category: "Rank" },
    { id: "wingman", name: "Wingman", namePt: "Wingman", category: "Rank" },
    { id: "faceit", name: "Faceit", namePt: "Faceit", category: "Rank" },
    { id: "coaching", name: "Coaching", namePt: "Coaching", category: "Skill" },
  ],
};
