import { useTranslation } from "react-i18next";

import { DateRangePicker } from "@/components/filters/date-range-picker";
import { FilterBar } from "@/components/filters/filter-bar";
import { SearchBox } from "@/components/filters/search-box";
import { useFilters } from "@/hooks/use-filters";

export function TransactionsToolbar() {
  const { t } = useTranslation("transactions");
  const { search, setPeriod } = useFilters();

  return (
    <div className="flex flex-wrap items-center gap-2">
      <SearchBox label={t("search")} placeholder={t("searchPlaceholder")} />
      <FilterBar>
        <DateRangePicker from={search.from} to={search.to} clearable onChange={({ from, to }) => setPeriod(from, to)} />
      </FilterBar>
    </div>
  );
}
