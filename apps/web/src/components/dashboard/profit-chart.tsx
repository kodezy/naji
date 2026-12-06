import type { Series } from "@naji/schemas";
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
import { SignedAmount } from "@/components/values/signed-amount";

const config = { profit: { label: "Realized profit", color: "var(--chart-profit)" } } satisfies ChartConfig;

type ProfitChartProps = { series: Series | undefined; empty: boolean };

export function ProfitChart({ series, empty }: ProfitChartProps) {
  const granularity = series?.granularity ?? "day";
  const points = toPoints(series?.buckets ?? []);

  return (
    <ChartCard
      title="Realized profit"
      table={{
        columns: ["Period", "Realized profit"],
        rows: (series?.buckets ?? []).map((bucket) => [
          formatBucketLabel(bucket.start, granularity),
          <SignedAmount key="profit" value={bucket.profit} />,
        ]),
      }}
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
            tickFormatter={(value: string) => formatTick(value, granularity)}
          />
          <YAxis tickLine={false} axisLine={false} width={72} tickFormatter={axisMoney} />
          <ReferenceLine y={0} stroke="var(--border)" />
          <ChartTooltip
            content={
              <ChartTooltipContent
                labelFormatter={(_, payload) => formatBucketLabel(String(payload?.[0]?.payload?.start), granularity)}
                formatter={(value) => (
                  <>
                    <span className="flex-1 text-muted-foreground">Realized profit</span>
                    <span className="tabular font-medium text-foreground">{tooltipSigned(Number(value))}</span>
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
}
