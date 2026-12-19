import type { RankingMetric } from "@naji/schemas";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { ChartCard } from "@/components/charts/chart-card";
import { RankedBarList } from "@/components/charts/ranked-bar-list";
import { SegmentedToggle } from "@/components/performance/segmented-toggle";
import { Money } from "@/components/values/money";
import { SignedAmount } from "@/components/values/signed-amount";
import type { FilterSearch } from "@/shared/filters/search";

type RankingRow = { id: string; label: string; subtitle?: string; value: string; search: FilterSearch };

type RankingCardProps = {
  title: string;
  emptyText: string;
  rows: RankingRow[] | undefined;
  actions?: ReactNode;
  signed?: boolean;
  metric?: RankingMetric;
  onMetricChange?: (metric: RankingMetric) => void;
};

export function RankingCard({ title, emptyText, rows, actions, signed, metric, onMetricChange }: RankingCardProps) {
  const { t } = useTranslation("performance");

  return (
    <ChartCard
      title={title}
      emptyText={emptyText}
      actions={
        <>
          {actions}
          {metric && onMetricChange && (
            <SegmentedToggle
              label={t("rankingMetric")}
              value={metric}
              options={[
                { value: "profit", label: t("profit") },
                { value: "sales", label: t("sales") },
              ]}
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
          display: signed || metric === "profit" ? <SignedAmount value={row.value} /> : <Money value={row.value} />,
        }))}
      />
    </ChartCard>
  );
}
