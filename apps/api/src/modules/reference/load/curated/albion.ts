import { REFERENCE_SOURCES } from "@naji/schemas";

import { ASSET_CATEGORIES, type CuratedGame, SERVICE_CATEGORIES } from "./curated-game.js";

export const albion: CuratedGame = {
  slug: "albion",
  name: "Albion Online",
  sources: [REFERENCE_SOURCES.albionData],
  assetCategories: ASSET_CATEGORIES,
  serviceCategories: SERVICE_CATEGORIES,
  currencies: [
    { id: "silver", name: "Silver", namePt: "Prata" },
    { id: "gold", name: "Gold", namePt: "Ouro" },
  ],
  services: [
    { id: "pve-fame", name: "PvE Fame", namePt: "Fama PvE", category: "Level" },
    { id: "pvp-fame", name: "PvP Fame", namePt: "Fama PvP", category: "Level" },
    { id: "spec", name: "Spec", namePt: "Spec", category: "Skill" },
    { id: "gathering", name: "Gathering", namePt: "Coleta", category: "Skill" },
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
