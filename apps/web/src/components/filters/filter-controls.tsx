import { useTranslation } from "react-i18next";

import { FilterSelect } from "@/components/filters/filter-select";
import type { useCatalogFilters } from "@/hooks/use-catalog-filters";
import { parseIds } from "@/shared/filters/ids";
import type { SecondaryFilterKey } from "@/shared/filters/search";

const COPY = {
  accountId: { label: "account", all: "allAccounts", search: "searchAccount", clear: "clearAccount" },
  serverId: { label: "server", all: "allServers", search: "searchServer", clear: "clearServer" },
  categoryId: { label: "category", all: "allCategories", search: "searchCategory", clear: "clearCategory" },
  assetId: { label: "asset", all: "allAssets", search: "searchAsset", clear: "clearAsset" },
  customerId: { label: "customer", all: "allCustomers", search: "searchCustomer", clear: "clearCustomer" },
  communityId: { label: "community", all: "allCommunities", search: "searchCommunity", clear: "clearCommunity" },
  recordKind: { label: "recordKind", all: "allKinds", search: "searchKind", clear: "clearKind" },
  serviceCategoryId: {
    label: "serviceCategory",
    all: "allServiceCategories",
    search: "searchServiceCategory",
    clear: "clearServiceCategory",
  },
} as const;

type SecondaryFilters = Pick<ReturnType<typeof useCatalogFilters>, "search" | "options" | "setFilters">;

export function FilterControls({ keys, filters }: { keys: SecondaryFilterKey[]; filters: SecondaryFilters }) {
  const { t } = useTranslation("filters");
  const { search, options, setFilters } = filters;

  return keys.map((key) => {
    const copy = COPY[key];
    const values = parseIds(search[key]);
    const rows = options(key);
    const unavailable = values
      .filter((id) => !rows.some((row) => row.id === id))
      .map((id) => ({ id, name: t("unknown") }));

    return (
      <FilterSelect
        key={key}
        label={t(copy.label)}
        allLabel={t(copy.all)}
        searchPlaceholder={t(copy.search)}
        clearLabel={t(copy.clear)}
        values={values}
        options={[...rows, ...unavailable]}
        onChange={(ids) => setFilters({ [key]: key === "recordKind" && ids.length > 1 ? undefined : ids })}
      />
    );
  });
}
