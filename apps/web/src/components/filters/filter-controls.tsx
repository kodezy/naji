import { FilterSelect } from "@/components/filters/filter-select";
import { useAccounts, useAssets, useCategories, useCustomers, useGames, useWorlds } from "@/hooks/use-catalog";
import { useFilters } from "@/hooks/use-filters";
import { parseIds } from "@/shared/filters/ids";
import { withGameWhenShared } from "@/shared/filters/option-label";
import { FILTER_KEYS, type FilterKey } from "@/shared/filters/search";

type Option = { id: string; name: string; gameId?: string };

type FilterSpec = { label: string; allLabel: string; options: Option[]; gameBound: boolean };

const GAME_BOUND: FilterKey[] = ["accountId", "worldId", "categoryId", "assetId"];

export function FilterControls({ keys = FILTER_KEYS }: { keys?: readonly FilterKey[] }) {
  const { search, setFilters } = useFilters();
  const specs: Record<FilterKey, FilterSpec> = {
    gameId: { label: "Game", allLabel: "All games", options: useGames().data ?? [], gameBound: false },
    accountId: { label: "Account", allLabel: "All accounts", options: useAccounts().data ?? [], gameBound: true },
    worldId: { label: "World", allLabel: "All worlds", options: useWorlds().data ?? [], gameBound: true },
    categoryId: {
      label: "Category",
      allLabel: "All categories",
      options: useCategories().data ?? [],
      gameBound: true,
    },
    assetId: { label: "Asset", allLabel: "All assets", options: useAssets().data ?? [], gameBound: true },
    customerId: { label: "Customer", allLabel: "All customers", options: useCustomers().data ?? [], gameBound: false },
  };
  const games = parseIds(search.gameId);
  const gameNames = new Map(specs.gameId.options.map((game) => [game.id, game.name]));

  function change(key: FilterKey, ids: string[]) {
    if (key !== "gameId") {
      return setFilters({ [key]: ids });
    }

    const pruned = Object.fromEntries(
      GAME_BOUND.map((bound) => [
        bound,
        parseIds(search[bound]).filter((id) => {
          const owner = specs[bound].options.find((option) => option.id === id)?.gameId;

          return ids.length === 0 || (owner !== undefined && ids.includes(owner));
        }),
      ]),
    );

    return setFilters({ gameId: ids, ...pruned });
  }

  return (
    <>
      {keys.map((key) => {
        const { label, allLabel, options, gameBound } = specs[key];

        return (
          <FilterSelect
            key={key}
            label={label}
            allLabel={allLabel}
            values={parseIds(search[key])}
            options={withGameWhenShared(
              gameBound && games.length > 0
                ? options.filter(({ gameId }) => gameId && games.includes(gameId))
                : options,
              gameNames,
            )}
            onChange={(ids) => change(key, ids)}
          />
        );
      })}
    </>
  );
}
