import type { Series } from "@naji/schemas";
import { memo, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, XAxis, YAxis } from "recharts";

import { ChartCard } from "@/components/charts/chart-card";
import {
  axisMoney,
  CHART_DRAW,
  CHART_HEIGHT_CLASS,
  formatBucketLabel,
  formatTick,
  MOBILE_MARGIN,
  tooltipSigned,
} from "@/components/performance/chart-format";
import { toPoints } from "@/components/performance/series-data";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { useLocale } from "@/shared/i18n/store";

type ProfitChartProps = { series: Series | undefined; empty: boolean };

export const ProfitChart = memo(function ProfitChart({ series, empty }: ProfitChartProps) {
  const { t } = useTranslation("performance");
  const locale = useLocale();
  const granularity = series?.granularity ?? "day";
  const points = useMemo(() => toPoints(series?.buckets ?? []), [series?.buckets]);
  const config = { profit: { label: t("realizedProfit"), color: "var(--chart-profit)" } } satisfies ChartConfig;

  return (
    <ChartCard
      title={t("realizedProfit")}
      emptyText={t("noActivity")}
      state={!series ? "loading" : empty ? "empty" : "ready"}
    >
      <ChartContainer config={config} className={CHART_HEIGHT_CLASS}>
        <BarChart data={points} margin={MOBILE_MARGIN}>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="start"
            tickLine={false}
            axisLine={false}
            minTickGap={24}
            tickFormatter={(value: string) => formatTick(value, granularity, locale)}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={72}
            tickFormatter={(value: number) => axisMoney(value, locale)}
          />
          <ReferenceLine y={0} stroke="var(--border)" />
          <ChartTooltip
            content={
              <ChartTooltipContent
                labelFormatter={(_, payload) =>
                  formatBucketLabel(String(payload?.[0]?.payload?.start), granularity, locale)
                }
                formatter={(value) => (
                  <>
                    <span className="flex-1 text-muted-foreground">{t("realizedProfit")}</span>
                    <span className="tabular font-medium text-foreground">{tooltipSigned(Number(value), locale)}</span>
                  </>
                )}
              />
            }
          />
          <Bar dataKey="profit" maxBarSize={28} radius={4} {...CHART_DRAW}>
            {points.map((point) => (
              <Cell key={point.start} fill={point.profit < 0 ? "var(--chart-loss)" : "var(--chart-profit)"} />
            ))}
          </Bar>
        </BarChart>
      </ChartContainer>
    </ChartCard>
  );
});
