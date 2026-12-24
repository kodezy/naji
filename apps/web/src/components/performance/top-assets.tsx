import { type AssetRankingMetric, assetRankingMetricSchema, type TopAsset, type TopCategory } from "@naji/schemas";
import { useTranslation } from "react-i18next";

import { RankingCard } from "@/components/performance/ranking-card";
import { SegmentedToggle } from "@/components/performance/segmented-toggle";
import { contextualOption } from "@/shared/filters/option-label";
import type { FilterSearch } from "@/shared/filters/search";

export type AssetSubject = "assets" | "categories";

type TopAssetsProps = {
  subject: AssetSubject;
  assets: TopAsset[] | undefined;
  categories: TopCategory[] | undefined;
  metric: AssetRankingMetric;
  scope: FilterSearch;
  showGameContext: boolean;
  onSubjectChange: (subject: AssetSubject) => void;
  onMetricChange: (metric: AssetRankingMetric) => void;
};

export function TopAssets({
  subject,
  assets,
  categories,
  metric,
  scope,
  showGameContext,
  onSubjectChange,
  onMetricChange,
}: TopAssetsProps) {
  const { t } = useTranslation("performance");
  const rows =
    subject === "assets"
      ? assets?.map(({ assetId, name, game, value, profit }) => {
          const option = contextualOption({ id: assetId, name, game }, showGameContext);

          return {
            id: option.id,
            label: option.name,
            subtitle: option.game,
            value,
            profit,
            search: { ...scope, assetId },
          };
        })
      : categories?.map(({ categoryIds, name, value, profit }) => ({
          id: name,
          label: name,
          value,
          profit,
          search: { ...scope, categoryId: categoryIds.join(",") },
        }));

  return (
    <RankingCard
      title={t("topAssets")}
      emptyText={metric === "roi" ? t("noSalesWithCost") : t("noSales")}
      rows={rows}
      actions={
        <SegmentedToggle
          label={t("rankingSubject")}
          value={subject}
          options={[
            { value: "assets", label: t("assets") },
            { value: "categories", label: t("categories") },
          ]}
          onChange={onSubjectChange}
        />
      }
      metric={metric}
      metrics={assetRankingMetricSchema.options}
      onMetricChange={onMetricChange}
    />
  );
}
