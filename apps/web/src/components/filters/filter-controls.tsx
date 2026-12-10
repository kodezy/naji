import { useTranslation } from "react-i18next";

import { FilterSelect } from "@/components/filters/filter-select";
import { useAccounts, useAssets, useCategories, useCustomers, useGames, useWorlds } from "@/hooks/use-catalog";
import { useFilters } from "@/hooks/use-filters";
import { parseIds } from "@/shared/filters/ids";
import { withGameWhenShared } from "@/shared/filters/option-label";
import { FILTER_KEYS, type FilterKey } from "@/shared/filters/search";

type Option = { id: string; name: string; gameId?: string };

type FilterCopy = {
  label: "game" | "account" | "world" | "category" | "asset" | "customer";
  all: "allGames" | "allAccounts" | "allWorlds" | "allCategories" | "allAssets" | "allCustomers";
  search: "searchGame" | "searchAccount" | "searchWorld" | "searchCategory" | "searchAsset" | "searchCustomer";
  clear: "clearGame" | "clearAccount" | "clearWorld" | "clearCategory" | "clearAsset" | "clearCustomer";
};

type FilterSpec = { copy: FilterCopy; options: Option[]; gameBound: boolean };

const GAME_BOUND: FilterKey[] = ["accountId", "worldId", "categoryId", "assetId"];

export function FilterControls({ keys = FILTER_KEYS }: { keys?: readonly FilterKey[] }) {
  const { t } = useTranslation("filters");
  const { search, setFilters } = useFilters();
  const specs: Record<FilterKey, FilterSpec> = {
    gameId: {
      copy: { label: "game", all: "allGames", search: "searchGame", clear: "clearGame" },
      options: useGames().data ?? [],
      gameBound: false,
    },
    accountId: {
      copy: { label: "account", all: "allAccounts", search: "searchAccount", clear: "clearAccount" },
      options: useAccounts().data ?? [],
      gameBound: true,
    },
    worldId: {
      copy: { label: "world", all: "allWorlds", search: "searchWorld", clear: "clearWorld" },
      options: useWorlds().data ?? [],
      gameBound: true,
    },
    categoryId: {
      copy: { label: "category", all: "allCategories", search: "searchCategory", clear: "clearCategory" },
      options: useCategories().data ?? [],
      gameBound: true,
    },
    assetId: {
      copy: { label: "asset", all: "allAssets", search: "searchAsset", clear: "clearAsset" },
      options: useAssets().data ?? [],
      gameBound: true,
    },
    customerId: {
      copy: { label: "customer", all: "allCustomers", search: "searchCustomer", clear: "clearCustomer" },
      options: useCustomers().data ?? [],
      gameBound: false,
    },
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
        const { copy, options, gameBound } = specs[key];

        return (
          <FilterSelect
            key={key}
            label={t(copy.label)}
            allLabel={t(copy.all)}
            searchPlaceholder={t(copy.search)}
            clearLabel={t(copy.clear)}
            emptyText={t("noResults")}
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
