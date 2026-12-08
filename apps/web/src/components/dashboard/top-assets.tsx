import type { RankingMetric, TopAsset } from "@naji/schemas";

import { RankingCard } from "@/components/dashboard/ranking-card";
import type { FilterSearch } from "@/shared/filters/search";

type TopAssetsProps = {
  assets: TopAsset[] | undefined;
  metric: RankingMetric;
  scope: FilterSearch;
  onMetricChange: (metric: RankingMetric) => void;
};

export function TopAssets({ assets, metric, scope, onMetricChange }: TopAssetsProps) {
  return (
    <RankingCard
      title="Top assets"
      emptyText="No sales in this period"
      rows={assets?.map((row) => ({
        id: row.assetId,
        label: row.name,
        value: row.value,
        search: { ...scope, assetId: row.assetId },
      }))}
      metric={metric}
      onMetricChange={onMetricChange}
    />
  );
}
