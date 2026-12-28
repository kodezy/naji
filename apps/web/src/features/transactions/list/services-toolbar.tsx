import type { ServiceStatus } from "@naji/schemas";
import { useTranslation } from "react-i18next";

import { DateRangePicker } from "@/components/filters/date-range-picker";
import { FilterBar } from "@/components/filters/filter-bar";
import { SearchBox } from "@/components/filters/search-box";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useFilters } from "@/hooks/use-filters";

type ServiceView = ServiceStatus | "ALL";

export const DEFAULT_SERVICE_VIEW: ServiceView = "IN_PROGRESS";

const VIEWS = [
  { value: "IN_PROGRESS", labelKey: "viewInProgress" },
  { value: "COMPLETED", labelKey: "viewCompleted" },
  { value: "CANCELED", labelKey: "viewCanceled" },
  { value: "ALL", labelKey: "viewAll" },
] as const;

const KEYS = ["accountId", "serverId", "customerId", "serviceCategoryId"] as const;

export function ServicesToolbar() {
  const { t } = useTranslation("transactions");
  const { search, setPeriod } = useFilters();

  return (
    <div className="flex flex-wrap items-center gap-2">
      <SearchBox label={t("searchServices")} placeholder={t("searchServicesPlaceholder")} />
      <FilterBar keys={KEYS}>
        <DateRangePicker from={search.from} to={search.to} clearable onChange={({ from, to }) => setPeriod(from, to)} />
      </FilterBar>
    </div>
  );
}

export function ServicesTabs() {
  const { t } = useTranslation("transactions");
  const { search, setStatus } = useFilters();
  const view: ServiceView = search.status ?? DEFAULT_SERVICE_VIEW;

  return (
    <Tabs
      value={view}
      onValueChange={(next) => setStatus(next === DEFAULT_SERVICE_VIEW ? undefined : (next as ServiceView))}
    >
      <TabsList aria-label={t("views")}>
        {VIEWS.map(({ value, labelKey }) => (
          <TabsTrigger key={value} value={value}>
            {t(labelKey)}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
