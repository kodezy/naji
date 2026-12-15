import type { RankingMetric } from "@naji/schemas";
import { useTranslation } from "react-i18next";

import { ChartCard } from "@/components/charts/chart-card";
import { RankedBarList } from "@/components/charts/ranked-bar-list";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Money } from "@/components/values/money";
import { SignedAmount } from "@/components/values/signed-amount";
import type { FilterSearch } from "@/shared/filters/search";

type RankingRow = { id: string; label: string; subtitle?: string; value: string; search: FilterSearch };

type RankingCardProps = {
  title: string;
  emptyText: string;
  rows: RankingRow[] | undefined;
  metric: RankingMetric;
  onMetricChange: (metric: RankingMetric) => void;
};

export function RankingCard({ title, emptyText, rows, metric, onMetricChange }: RankingCardProps) {
  const { t } = useTranslation("performance");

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
      state={!rows ? "loading" : rows.length === 0 ? "empty" : "ready"}
    >
      <RankedBarList
        items={(rows ?? []).map((row) => ({
          ...row,
          value: Number(row.value),
          display: metric === "profit" ? <SignedAmount value={row.value} /> : <Money value={row.value} />,
        }))}
      />
    </ChartCard>
  );
}
