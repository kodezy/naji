import type { Series } from "@naji/schemas";
import { memo, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from "recharts";

import { ChartCard } from "@/components/charts/chart-card";
import {
  axisPercent,
  CHART_DRAW,
  CHART_HEIGHT_CLASS,
  formatBucketLabel,
  formatTick,
  MOBILE_MARGIN,
  tooltipPercent,
} from "@/components/performance/chart-format";
import { toPoints } from "@/components/performance/series-data";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { useLocale } from "@/shared/i18n/store";

type PercentKey = "margin" | "roi";

type PercentChartProps = {
  title: string;
  dataKey: PercentKey;
  series: Series | undefined;
  empty: boolean;
};

export const PercentChart = memo(function PercentChart({ title, dataKey, series, empty }: PercentChartProps) {
  const { t } = useTranslation("performance");
  const locale = useLocale();
  const granularity = series?.granularity ?? "day";
  const config: ChartConfig = { [dataKey]: { label: title, color: "var(--chart-cumulative)" } };
  const points = useMemo(() => toPoints(series?.buckets ?? []), [series?.buckets]);

  return (
    <ChartCard title={title} emptyText={t("noActivity")} state={!series ? "loading" : empty ? "empty" : "ready"}>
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
            tickFormatter={(value: number) => axisPercent(value, locale)}
          />
          <ReferenceLine y={0} stroke="var(--border)" />
          <ChartTooltip
            filterNull={false}
            cursor={{ strokeWidth: 1 }}
            content={
              <ChartTooltipContent
                labelFormatter={(_, payload) =>
                  formatBucketLabel(String(payload?.[0]?.payload?.start), granularity, locale)
                }
                formatter={(value) => (
                  <>
                    <span className="flex-1 text-muted-foreground">{title}</span>
                    <span className="tabular font-medium text-foreground">
                      {tooltipPercent(value == null ? null : Number(value), locale)}
                    </span>
                  </>
                )}
              />
            }
          />
          <Line
            dataKey={dataKey}
            type="linear"
            stroke={`var(--color-${dataKey})`}
            strokeWidth={2}
            dot={false}
            connectNulls
            activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2 }}
            {...CHART_DRAW}
          />
        </LineChart>
      </ChartContainer>
    </ChartCard>
  );
});
