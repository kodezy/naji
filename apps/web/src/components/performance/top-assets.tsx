import type { RankingMetric, TopAsset } from "@naji/schemas";
import { useTranslation } from "react-i18next";

import { RankingCard } from "@/components/performance/ranking-card";
import { contextualOption } from "@/shared/filters/option-label";
import type { FilterSearch } from "@/shared/filters/search";

type TopAssetsProps = {
  assets: TopAsset[] | undefined;
  metric: RankingMetric;
  scope: FilterSearch;
  showGameContext: boolean;
  onMetricChange: (metric: RankingMetric) => void;
};

export function TopAssets({ assets, metric, scope, showGameContext, onMetricChange }: TopAssetsProps) {
  const { t } = useTranslation("performance");

  return (
    <RankingCard
      title={t("topAssets")}
      emptyText={t("noSales")}
      rows={assets?.map(({ assetId, name, game, value }) => {
        const option = contextualOption({ id: assetId, name, game }, showGameContext);

        return {
          id: option.id,
          label: option.name,
          subtitle: option.game,
          value,
          search: { ...scope, assetId },
        };
      })}
      metric={metric}
      onMetricChange={onMetricChange}
    />
  );
}
