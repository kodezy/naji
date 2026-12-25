import { albion } from "./curated/albion.js";
import { cs2 } from "./curated/cs2.js";
import type { CuratedGame } from "./curated/curated-game.js";
import { osrs } from "./curated/osrs.js";
import { rs3 } from "./curated/rs3.js";
import { tibia } from "./curated/tibia.js";
import type { SourceAdapter } from "./source.js";
import { fetchAlbion } from "./sources/albion.js";
import { fetchCs2 } from "./sources/csgo-api.js";
import { fetchOsrs, fetchRs3 } from "./sources/runescape-wiki.js";
import { fetchTibia } from "./sources/tibia.js";

export type LoadableGame = { curated: CuratedGame; fetch: SourceAdapter };

export const LOADABLE_GAMES: LoadableGame[] = [
  { curated: tibia, fetch: fetchTibia },
  { curated: osrs, fetch: fetchOsrs },
  { curated: rs3, fetch: fetchRs3 },
  { curated: cs2, fetch: fetchCs2 },
  { curated: albion, fetch: fetchAlbion },
];
