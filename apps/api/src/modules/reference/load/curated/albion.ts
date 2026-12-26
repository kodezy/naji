import { ASSET_CATEGORIES, type CuratedGame, INTERMEDIARY_CATEGORY } from "./curated-game.js";

export const albion: CuratedGame = {
  slug: "albion",
  name: "Albion Online",
  assetCategories: ASSET_CATEGORIES,
  serviceCategories: [
    { id: "fame", name: "Fame", icon: "trending-up" },
    { id: "gathering", name: "Gathering", icon: "leaf" },
    INTERMEDIARY_CATEGORY,
  ],
  currencies: [
    { id: "silver", name: "Silver" },
    { id: "gold", name: "Gold" },
  ],
  services: [
    { id: "pve-fame", name: "PvE Fame", category: "Fame" },
    { id: "pvp-fame", name: "PvP Fame", category: "Fame" },
    { id: "spec", name: "Spec", category: "Fame" },
    { id: "gathering", name: "Gathering", category: "Gathering" },
  ],
  servers: {
    source: "https://albiononline.com/news/invasion-day-nov-2026",
    checkedOn: "2026-12-25",
    entries: [
      { id: "americas", name: "Americas" },
      { id: "asia", name: "Asia" },
      { id: "europe", name: "Europe" },
    ],
  },
};
