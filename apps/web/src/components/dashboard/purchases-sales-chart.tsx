import type { Series } from "@naji/schemas";
import { memo, useMemo } from "react";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";

import { ChartCard } from "@/components/charts/chart-card";
import {
  axisMoney,
  CHART_DRAW,
  CHART_DRAW_STAGGER_MS,
  CHART_HEIGHT_CLASS,
  DESKTOP_MARGIN,
  formatBucketLabel,
  formatTick,
  MOBILE_MARGIN,
  tooltipMoney,
} from "@/components/dashboard/chart-format";
import { endLabelsFit, toPoints } from "@/components/dashboard/series-data";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { useIsMobile } from "@/hooks/use-mobile";
import { useLocale } from "@/shared/i18n/store";

const config = {
  purchases: { label: "Purchases", color: "var(--chart-purchases)" },
  sales: { label: "Sales", color: "var(--chart-sales)" },
} satisfies ChartConfig;

type PurchasesSalesChartProps = { series: Series | undefined; empty: boolean };

export const PurchasesSalesChart = memo(function PurchasesSalesChart({ series, empty }: PurchasesSalesChartProps) {
  const locale = useLocale();
  const isMobile = useIsMobile();
  const granularity = series?.granularity ?? "day";
  const points = useMemo(() => toPoints(series?.buckets ?? []), [series?.buckets]);
  const showLabels = !isMobile && endLabelsFit(points);

  return (
    <ChartCard
      title="Purchases vs Sales"
      legend={[
        { label: "Purchases", color: config.purchases.color },
        { label: "Sales", color: config.sales.color },
      ]}
      state={!series ? "loading" : empty ? "empty" : "ready"}
    >
      <ChartContainer config={config} className={CHART_HEIGHT_CLASS}>
        <LineChart data={points} margin={isMobile ? MOBILE_MARGIN : DESKTOP_MARGIN}>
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
          <ChartTooltip
            cursor={{ strokeWidth: 1 }}
            content={
              <ChartTooltipContent
                labelFormatter={(_, payload) =>
                  formatBucketLabel(String(payload?.[0]?.payload?.start), granularity, locale)
                }
                formatter={(value, name) => (
                  <>
                    <span
                      className="size-2.5 shrink-0 rounded-[2px]"
                      style={{ backgroundColor: `var(--color-${name})` }}
                    />
                    <span className="flex-1 text-muted-foreground">{config[name as keyof typeof config].label}</span>
                    <span className="tabular font-medium text-foreground">{tooltipMoney(Number(value), locale)}</span>
                  </>
                )}
              />
            }
          />
          {(["purchases", "sales"] as const).map((key) => (
            <Line
              key={key}
              dataKey={key}
              type="linear"
              stroke={`var(--color-${key})`}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2 }}
              animationBegin={key === "sales" ? CHART_DRAW_STAGGER_MS : 0}
              label={showLabels ? endLabel(key, points.length) : undefined}
              {...CHART_DRAW}
            />
          ))}
        </LineChart>
      </ChartContainer>
    </ChartCard>
  );
});

function endLabel(key: keyof typeof config, count: number) {
  return ({ x, y, index }: { x?: number | string; y?: number | string; index?: number }) =>
    index === count - 1 ? (
      <text key={key} x={Number(x) + 8} y={Number(y)} dy={4} className="fill-muted-foreground text-xs">
        {config[key].label}
      </text>
    ) : (
      <g key={`${key}-${index}`} />
    );
}
