import type { Series } from "@naji/schemas";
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
} from "@/components/dashboard/chart-format";
import { toPoints } from "@/components/dashboard/series-data";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { SignedAmount } from "@/components/values/signed-amount";

const config = {
  cumulativeProfit: { label: "Cumulative profit", color: "var(--chart-cumulative)" },
} satisfies ChartConfig;

type CumulativeProfitChartProps = { series: Series | undefined; empty: boolean };

export function CumulativeProfitChart({ series, empty }: CumulativeProfitChartProps) {
  const granularity = series?.granularity ?? "day";
  const points = toPoints(series?.buckets ?? []);

  return (
    <ChartCard
      title="Cumulative profit"
      table={{
        columns: ["Period", "Cumulative profit"],
        rows: (series?.buckets ?? []).map((bucket) => [
          formatBucketLabel(bucket.start, granularity),
          <SignedAmount key="cumulative" value={bucket.cumulativeProfit} />,
        ]),
      }}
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
            tickFormatter={(value: string) => formatTick(value, granularity)}
          />
          <YAxis tickLine={false} axisLine={false} width={72} tickFormatter={axisMoney} />
          <ReferenceLine y={0} stroke="var(--border)" />
          <ChartTooltip
            cursor={{ strokeWidth: 1 }}
            content={
              <ChartTooltipContent
                labelFormatter={(_, payload) => formatBucketLabel(String(payload?.[0]?.payload?.start), granularity)}
                formatter={(value) => (
                  <>
                    <span className="flex-1 text-muted-foreground">Cumulative profit</span>
                    <span className="tabular font-medium text-foreground">{tooltipSigned(Number(value))}</span>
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
}
