import { matchRank, type ReferenceGame } from "@naji/schemas";

import type { Locale } from "@/shared/i18n/locale";
import { referenceName } from "@/shared/reference/reference-name";

export function findGames(games: ReferenceGame[], typed: string, locale: Locale): ReferenceGame[] {
  const byName = games.toSorted((a, b) =>
    referenceName(a.names, locale).localeCompare(referenceName(b.names, locale), locale),
  );

  if (!typed) {
    return byName;
  }

  return byName
    .flatMap((game) => {
      const ranks = [...gameNames(game), game.slug].flatMap((name) => matchRank(name, typed) ?? []);

      return ranks.length > 0 ? [{ game, rank: Math.min(...ranks) }] : [];
    })
    .toSorted((a, b) => a.rank - b.rank)
    .map(({ game }) => game);
}

export function gameNames({ names }: ReferenceGame): string[] {
  return Object.values(names).flatMap((name) => name ?? []);
}
