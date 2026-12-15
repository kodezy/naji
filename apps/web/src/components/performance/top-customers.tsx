import type { RankingMetric, TopCustomer } from "@naji/schemas";
import { useTranslation } from "react-i18next";

import { RankingCard } from "@/components/performance/ranking-card";
import type { FilterSearch } from "@/shared/filters/search";

type TopCustomersProps = {
  customers: TopCustomer[] | undefined;
  metric: RankingMetric;
  scope: FilterSearch;
  onMetricChange: (metric: RankingMetric) => void;
};

export function TopCustomers({ customers, metric, scope, onMetricChange }: TopCustomersProps) {
  const { t } = useTranslation("performance");

  return (
    <RankingCard
      title={t("topCustomers")}
      emptyText={t("noCustomers")}
      rows={customers?.map((row) => ({
        id: row.customerId,
        label: row.name,
        value: row.value,
        search: { ...scope, customerId: row.customerId },
      }))}
      metric={metric}
      onMetricChange={onMetricChange}
    />
  );
}
