import type { Series } from "@naji/schemas";
import { memo, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from "recharts";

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

type CumulativeProfitChartProps = { series: Series | undefined; empty: boolean };

export const CumulativeProfitChart = memo(function CumulativeProfitChart({
  series,
  empty,
}: CumulativeProfitChartProps) {
  const { t } = useTranslation("performance");
  const locale = useLocale();
  const granularity = series?.granularity ?? "day";
  const points = useMemo(() => toPoints(series?.buckets ?? []), [series?.buckets]);
  const config = {
    cumulativeProfit: { label: t("cumulativeProfit"), color: "var(--chart-cumulative)" },
  } satisfies ChartConfig;

  return (
    <ChartCard
      title={t("cumulativeProfit")}
      emptyText={t("noActivity")}
      state={!series ? "loading" : empty ? "empty" : "ready"}
    >
      <ChartContainer config={config} className={CHART_HEIGHT_CLASS}>
        <LineChart data={points} margin={MOBILE_MARGIN}>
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
            cursor={{ strokeWidth: 1 }}
            content={
              <ChartTooltipContent
                labelFormatter={(_, payload) =>
                  formatBucketLabel(String(payload?.[0]?.payload?.start), granularity, locale)
                }
                formatter={(value) => (
                  <>
                    <span className="flex-1 text-muted-foreground">{t("cumulativeProfit")}</span>
                    <span className="tabular font-medium text-foreground">{tooltipSigned(Number(value), locale)}</span>
                  </>
                )}
              />
            }
          />
          <Line
            dataKey="cumulativeProfit"
            type="linear"
            stroke="var(--color-cumulativeProfit)"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2 }}
            {...CHART_DRAW}
          />
        </LineChart>
      </ChartContainer>
    </ChartCard>
  );
});
