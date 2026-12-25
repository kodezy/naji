import type { CuratedGame } from "./curated/curated-game.js";
import { osrs } from "./curated/osrs.js";
import type { SourceAdapter } from "./source.js";
import { fetchOsrs } from "./sources/runescape-wiki.js";

export type LoadableGame = { curated: CuratedGame; fetch: SourceAdapter };

export const LOADABLE_GAMES: LoadableGame[] = [{ curated: osrs, fetch: fetchOsrs }];
