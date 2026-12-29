import type { AssetRankingMetric } from "@naji/schemas";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { Money } from "@/components/values/money";
import { SignedAmount } from "@/components/values/signed-amount";
import { ChartCard } from "@/features/performance/components/chart-card";
import { RankedBarList } from "@/features/performance/components/ranked-bar-list";
import { SegmentedToggle } from "@/features/performance/components/segmented-toggle";
import type { FilterSearch } from "@/shared/filters/search";
import { useFormat } from "@/shared/i18n/use-format";

type RankingRow = {
  id: string;
  label: string;
  subtitle?: string;
  value: string;
  profit?: string;
  search: FilterSearch;
};

type RankingCardProps<M extends AssetRankingMetric> = {
  title: string;
  emptyText: string;
  rows: RankingRow[] | undefined;
  actions?: ReactNode;
  signed?: boolean;
  metric?: M;
  metrics?: readonly M[];
  onMetricChange?: (metric: M) => void;
};

export function RankingCard<M extends AssetRankingMetric>({
  title,
  emptyText,
  rows,
  actions,
  signed,
  metric,
  metrics,
  onMetricChange,
}: RankingCardProps<M>) {
  const { t } = useTranslation("performance");
  const metricLabels = { profit: t("profit"), sales: t("sales"), roi: t("roi") };

  return (
    <ChartCard
      title={title}
      emptyText={emptyText}
      actions={
        <>
          {actions}
          {metric && metrics && onMetricChange && (
            <SegmentedToggle
              label={t("rankingMetric")}
              value={metric}
              options={metrics.map((value) => ({ value, label: metricLabels[value] }))}
              onChange={onMetricChange}
            />
          )}
        </>
      }
      state={!rows ? "loading" : rows.length === 0 ? "empty" : "ready"}
    >
      <RankedBarList
        items={(rows ?? []).map((row) => ({
          ...row,
          value: Number(row.value),
          display:
            metric === "roi" ? (
              <RoiValue roi={row.value} profit={row.profit} />
            ) : signed || metric === "profit" ? (
              <SignedAmount value={row.value} />
            ) : (
              <Money value={row.value} />
            ),
        }))}
      />
    </ChartCard>
  );
}

function RoiValue({ roi, profit }: { roi: string; profit: string | undefined }) {
  const { percent, signed } = useFormat();

  return (
    <span className="tabular flex items-baseline gap-3">
      {profit && <span className="text-xs text-muted-foreground">{signed(profit).text}</span>}
      {percent(roi)}
    </span>
  );
}
