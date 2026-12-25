import { ASSET_CATEGORIES, type CuratedGame, SERVICE_CATEGORIES } from "./curated-game.js";

export const albion: CuratedGame = {
  slug: "albion",
  name: "Albion Online",
  assetCategories: ASSET_CATEGORIES,
  serviceCategories: SERVICE_CATEGORIES,
  currencies: [
    { id: "silver", name: "Silver" },
    { id: "gold", name: "Gold" },
  ],
  services: [
    { id: "pve-fame", name: "PvE Fame", category: "Level" },
    { id: "pvp-fame", name: "PvP Fame", category: "Level" },
    { id: "spec", name: "Spec", category: "Skill" },
    { id: "gathering", name: "Gathering", category: "Skill" },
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
