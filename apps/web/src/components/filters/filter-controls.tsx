import { useTranslation } from "react-i18next";

import { FilterSelect } from "@/components/filters/filter-select";
import { useCatalogFilters } from "@/hooks/use-catalog-filters";
import { parseIds } from "@/shared/filters/ids";
import { withGameWhenShared } from "@/shared/filters/option-label";
import { FILTER_KEYS, type FilterKey } from "@/shared/filters/search";

type FilterCopy = {
  label: "game" | "account" | "server" | "category" | "asset" | "customer";
  all: "allGames" | "allAccounts" | "allServers" | "allCategories" | "allAssets" | "allCustomers";
  search: "searchGame" | "searchAccount" | "searchServer" | "searchCategory" | "searchAsset" | "searchCustomer";
  clear: "clearGame" | "clearAccount" | "clearServer" | "clearCategory" | "clearAsset" | "clearCustomer";
};

type FilterSpec = { copy: FilterCopy; gameBound: boolean };

export function FilterControls({ keys = FILTER_KEYS }: { keys?: readonly FilterKey[] }) {
  const { t } = useTranslation("filters");
  const { search, options, games, gameNames, change } = useCatalogFilters();
  const specs: Record<FilterKey, FilterSpec> = {
    gameId: {
      copy: { label: "game", all: "allGames", search: "searchGame", clear: "clearGame" },
      gameBound: false,
    },
    accountId: {
      copy: { label: "account", all: "allAccounts", search: "searchAccount", clear: "clearAccount" },
      gameBound: true,
    },
    serverId: {
      copy: { label: "server", all: "allServers", search: "searchServer", clear: "clearServer" },
      gameBound: true,
    },
    categoryId: {
      copy: { label: "category", all: "allCategories", search: "searchCategory", clear: "clearCategory" },
      gameBound: true,
    },
    assetId: {
      copy: { label: "asset", all: "allAssets", search: "searchAsset", clear: "clearAsset" },
      gameBound: true,
    },
    customerId: {
      copy: { label: "customer", all: "allCustomers", search: "searchCustomer", clear: "clearCustomer" },
      gameBound: false,
    },
  };

  return (
    <>
      {keys.map((key) => {
        const { copy, gameBound } = specs[key];
        const rows = options[key];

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
              gameBound && games.length > 0 ? rows.filter(({ gameId }) => gameId && games.includes(gameId)) : rows,
              gameNames,
            )}
            onChange={(ids) => change(key, ids)}
          />
        );
      })}
    </>
  );
}
