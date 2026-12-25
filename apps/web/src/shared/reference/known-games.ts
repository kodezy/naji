import { matchRank, type ReferenceGame } from "@naji/schemas";

export function findGames(games: ReferenceGame[], typed: string): ReferenceGame[] {
  const byName = games.toSorted((a, b) => a.name.localeCompare(b.name, "en"));

  if (!typed) {
    return byName;
  }

  return byName
    .flatMap((game) => {
      const ranks = [game.name, game.slug].flatMap((name) => matchRank(name, typed) ?? []);

      return ranks.length > 0 ? [{ game, rank: Math.min(...ranks) }] : [];
    })
    .toSorted((a, b) => a.rank - b.rank)
    .map(({ game }) => game);
}
