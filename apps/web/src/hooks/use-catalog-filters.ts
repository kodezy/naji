import { useAccounts, useAssets, useCategories, useCustomers, useGames, useServers } from "@/hooks/use-catalog";
import { useFilters } from "@/hooks/use-filters";
import { parseIds } from "@/shared/filters/ids";
import type { FilterKey } from "@/shared/filters/search";

type Option = { id: string; name: string; gameId?: string };

const GAME_BOUND = ["accountId", "serverId", "categoryId", "assetId"] as const;

export function useCatalogFilters() {
  const { search, activeKeys, setFilters } = useFilters();
  const options: Record<FilterKey, Option[]> = {
    gameId: useGames().data ?? [],
    accountId: useAccounts().data ?? [],
    serverId: useServers().data ?? [],
    categoryId: useCategories().data ?? [],
    assetId: useAssets().data ?? [],
    customerId: useCustomers().data ?? [],
  };
  const games = parseIds(search.gameId);
  const gameNames = new Map(options.gameId.map(({ id, name }) => [id, name]));

  function change(key: FilterKey, ids: string[]) {
    if (key !== "gameId") {
      return setFilters({ [key]: ids });
    }

    const pruned = Object.fromEntries(
      GAME_BOUND.map((bound) => [
        bound,
        parseIds(search[bound]).filter((id) => {
          const owner = options[bound].find((option) => option.id === id)?.gameId;

          return ids.length > 0
            ? owner !== undefined && ids.includes(owner)
            : owner === undefined || !games.includes(owner);
        }),
      ]),
    );

    return setFilters({ gameId: ids, ...pruned });
  }

  return { search, activeKeys, options, games, gameNames, change };
}
