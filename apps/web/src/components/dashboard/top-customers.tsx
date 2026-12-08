import type { RankingMetric, TopCustomer } from "@naji/schemas";

import { RankingCard } from "@/components/dashboard/ranking-card";
import type { FilterSearch } from "@/shared/filters/search";

type TopCustomersProps = {
  customers: TopCustomer[] | undefined;
  metric: RankingMetric;
  scope: FilterSearch;
  onMetricChange: (metric: RankingMetric) => void;
};

export function TopCustomers({ customers, metric, scope, onMetricChange }: TopCustomersProps) {
  return (
    <RankingCard
      title="Top customers"
      emptyText="No customers with activity in this period"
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
