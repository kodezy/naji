import type { CategoryIcon, ReferenceSource } from "@naji/schemas";

import { CURRENCY_CATEGORY } from "../../currency-category.js";

export type CuratedCategory = { id: string; name: string; icon: CategoryIcon };
export type CuratedCurrency = { id: string; name: string; namePt?: string };
export type CuratedService = { id: string; name: string; namePt: string; category: string };
export type CuratedServers = { source: string; checkedOn: string; entries: { id: string; name: string }[] };

export type CuratedGame = {
  slug: string;
  name: string;
  namePt?: string;
  sources: ReferenceSource[];
  assetCategories: CuratedCategory[];
  serviceCategories: CuratedCategory[];
  currencies: CuratedCurrency[];
  services: CuratedService[];
  servers?: CuratedServers;
};

export const ASSET_CATEGORIES: CuratedCategory[] = [
  { id: "item", name: "Item", icon: "package" },
  { id: "character", name: "Character", icon: "user-round" },
  { id: "currency", name: CURRENCY_CATEGORY, icon: "coins" },
];

export const SERVICE_CATEGORIES: CuratedCategory[] = [
  { id: "level", name: "Level", icon: "trending-up" },
  { id: "quest", name: "Quest", icon: "scroll-text" },
  { id: "skill", name: "Skill", icon: "wand-sparkles" },
  { id: "intermediary", name: "Intermediary", icon: "handshake" },
];

export const BOSS_CATEGORY: CuratedCategory = { id: "boss", name: "Boss", icon: "skull" };
