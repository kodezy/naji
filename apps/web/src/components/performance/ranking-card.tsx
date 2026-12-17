import type { RankingMetric } from "@naji/schemas";
import { useTranslation } from "react-i18next";

import { ChartCard } from "@/components/charts/chart-card";
import { RankedBarList } from "@/components/charts/ranked-bar-list";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Money } from "@/components/values/money";
import { SignedAmount } from "@/components/values/signed-amount";
import type { RankingQuery } from "@/hooks/use-performance";
import type { FilterSearch } from "@/shared/filters/search";

type RankingRow = { id: string; label: string; subtitle?: string; value: string; search: FilterSearch };

type RankingCardProps<T> = {
  title: string;
  emptyText: string;
  ranking: RankingQuery<T>;
  toRow: (row: T) => RankingRow;
  metric: RankingMetric;
  onMetricChange: (metric: RankingMetric) => void;
};

export function RankingCard<T>({ title, emptyText, ranking, toRow, metric, onMetricChange }: RankingCardProps<T>) {
  const { t } = useTranslation("performance");
  const { data, isError, isFetching, isPlaceholderData, refetch } = ranking;
  const failed = isError && !isFetching && !data;
  const rows = data?.rows;
  const displayedMetric = data?.metric ?? metric;

  return (
    <ChartCard
      title={title}
      emptyText={emptyText}
      actions={
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          aria-label={t("rankingMetric")}
          value={metric}
          onValueChange={(next) => next && onMetricChange(next as RankingMetric)}
        >
          <ToggleGroupItem value="profit">{t("profit")}</ToggleGroupItem>
          <ToggleGroupItem value="volume">{t("volume")}</ToggleGroupItem>
        </ToggleGroup>
      }
      status={
        <p role="status" className="min-h-4 text-xs text-muted-foreground">
          {isPlaceholderData && t("rankingUpdating", { metric: t(displayedMetric) })}
        </p>
      }
      state={failed || rows?.length ? "ready" : rows ? "empty" : "loading"}
    >
      {failed ? (
        <div className="flex h-64 flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
          <p role="alert">{t("rankingLoadFailed")}</p>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            {t("retryRanking")}
          </Button>
        </div>
      ) : (
        <RankedBarList
          refreshing={isPlaceholderData}
          items={(rows ?? []).map((item) => {
            const row = toRow(item);

            return {
              ...row,
              value: Number(row.value),
              display: displayedMetric === "profit" ? <SignedAmount value={row.value} /> : <Money value={row.value} />,
            };
          })}
        />
      )}
    </ChartCard>
  );
}
