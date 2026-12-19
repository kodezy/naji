import type { Series } from "@naji/schemas";
import { memo, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from "recharts";

import { ChartCard } from "@/components/charts/chart-card";
import {
  axisMoney,
  axisPercent,
  CHART_DRAW,
  CHART_HEIGHT_CLASS,
  formatBucketLabel,
  formatTick,
  MOBILE_MARGIN,
  tooltipPercent,
  tooltipSigned,
} from "@/components/performance/chart-format";
import { SegmentedToggle } from "@/components/performance/segmented-toggle";
import { toPoints } from "@/components/performance/series-data";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { useLocale } from "@/shared/i18n/store";

const TRENDS = ["cumulativeProfit", "margin", "roi"] as const;

type Trend = (typeof TRENDS)[number];

const TREND_LABELS = { cumulativeProfit: "cumulative", margin: "margin", roi: "roi" } as const;

const TREND_TITLES = { cumulativeProfit: "cumulativeProfit", margin: "margin", roi: "roi" } as const;

type TrendChartProps = { series: Series | undefined; empty: boolean };

export const TrendChart = memo(function TrendChart({ series, empty }: TrendChartProps) {
  const { t } = useTranslation("performance");
  const locale = useLocale();
  const [trend, setTrend] = useState<Trend>("cumulativeProfit");
  const granularity = series?.granularity ?? "day";
  const points = useMemo(() => toPoints(series?.buckets ?? []), [series?.buckets]);
  const percent = trend !== "cumulativeProfit";
  const color = `var(--color-${trend})`;
  const lone = percent && points.filter((point) => point[trend] !== null).length === 1;
  const title = t(TREND_TITLES[trend]);
  const config = { [trend]: { label: title, color: "var(--chart-cumulative)" } } satisfies ChartConfig;

  return (
    <ChartCard
      title={title}
      emptyText={t("noActivity")}
      actions={
        <SegmentedToggle
          label={t("trendMetric")}
          value={trend}
          options={TRENDS.map((value) => ({ value, label: t(TREND_LABELS[value]) }))}
          onChange={setTrend}
        />
      }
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
            tickFormatter={(value: number) => (percent ? axisPercent(value, locale) : axisMoney(value, locale))}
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
                      {value == null
                        ? t("noAssetSales")
                        : percent
                          ? tooltipPercent(Number(value), locale)
                          : tooltipSigned(Number(value), locale)}
                    </span>
                  </>
                )}
              />
            }
          />
          <Line
            key={trend}
            dataKey={trend}
            type="linear"
            stroke={color}
            strokeWidth={2}
            dot={lone ? { r: 3, fill: color, strokeWidth: 0 } : false}
            activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2 }}
            {...CHART_DRAW}
          />
        </LineChart>
      </ChartContainer>
    </ChartCard>
  );
});
