import type { Series } from "@naji/schemas";
import { memo, useMemo } from "react";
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
} from "@/components/dashboard/chart-format";
import { toPoints } from "@/components/dashboard/series-data";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { useLocale } from "@/shared/i18n/store";

const config = { profit: { label: "Realized profit", color: "var(--chart-profit)" } } satisfies ChartConfig;

type ProfitChartProps = { series: Series | undefined; empty: boolean };

export const ProfitChart = memo(function ProfitChart({ series, empty }: ProfitChartProps) {
  const locale = useLocale();
  const granularity = series?.granularity ?? "day";
  const points = useMemo(() => toPoints(series?.buckets ?? []), [series?.buckets]);

  return (
    <ChartCard title="Realized profit" state={!series ? "loading" : empty ? "empty" : "ready"}>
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
                    <span className="flex-1 text-muted-foreground">Realized profit</span>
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
