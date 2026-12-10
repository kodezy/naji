import type { RankingMetric, TopAsset } from "@naji/schemas";
import { useTranslation } from "react-i18next";

import { RankingCard } from "@/components/dashboard/ranking-card";
import type { FilterSearch } from "@/shared/filters/search";

type TopAssetsProps = {
  assets: TopAsset[] | undefined;
  metric: RankingMetric;
  scope: FilterSearch;
  onMetricChange: (metric: RankingMetric) => void;
};

export function TopAssets({ assets, metric, scope, onMetricChange }: TopAssetsProps) {
  const { t } = useTranslation("dashboard");

  return (
    <RankingCard
      title={t("topAssets")}
      emptyText={t("noSales")}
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
