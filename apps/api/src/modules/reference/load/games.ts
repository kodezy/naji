import type { CuratedGame } from "./curated/curated-game.js";
import { osrs } from "./curated/osrs.js";
import { tibia } from "./curated/tibia.js";
import type { SourceAdapter } from "./source.js";
import { fetchOsrs } from "./sources/runescape-wiki.js";
import { fetchTibia } from "./sources/tibia.js";

export type LoadableGame = { curated: CuratedGame; fetch: SourceAdapter };

export const LOADABLE_GAMES: LoadableGame[] = [
  { curated: tibia, fetch: fetchTibia },
  { curated: osrs, fetch: fetchOsrs },
];
