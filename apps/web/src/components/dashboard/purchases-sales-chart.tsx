import type { Granularity, Series } from "@naji/schemas";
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
import { type SeriesPoint, toPoints } from "@/components/dashboard/series-data";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Money } from "@/components/values/money";
import { useIsMobile } from "@/hooks/use-mobile";

const config = {
  purchases: { label: "Purchases", color: "var(--chart-purchases)" },
  sales: { label: "Sales", color: "var(--chart-sales)" },
} satisfies ChartConfig;

type PurchasesSalesChartProps = {
  series: Series | undefined;
  empty: boolean;
  onGranularityChange: (granularity: Granularity) => void;
};

export function PurchasesSalesChart({ series, empty, onGranularityChange }: PurchasesSalesChartProps) {
  const isMobile = useIsMobile();
  const granularity = series?.granularity ?? "day";
  const points = toPoints(series?.buckets ?? []);
  const lifts = labelLifts(points);

  return (
    <ChartCard
      title="Purchases vs Sales"
      legend={[
        { label: "Purchases", color: config.purchases.color },
        { label: "Sales", color: config.sales.color },
      ]}
      actions={
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          aria-label="Granularity"
          value={granularity}
          onValueChange={(next) => next && onGranularityChange(next as Granularity)}
        >
          <ToggleGroupItem value="day">Day</ToggleGroupItem>
          <ToggleGroupItem value="week">Week</ToggleGroupItem>
          <ToggleGroupItem value="month">Month</ToggleGroupItem>
        </ToggleGroup>
      }
      table={{
        columns: ["Period", "Purchases", "Sales"],
        rows: (series?.buckets ?? []).map((bucket) => [
          formatBucketLabel(bucket.start, granularity),
          <Money key="purchases" value={bucket.purchases} />,
          <Money key="sales" value={bucket.sales} />,
        ]),
      }}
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
            tickFormatter={(value: string) => formatTick(value, granularity)}
          />
          <YAxis tickLine={false} axisLine={false} width={72} tickFormatter={axisMoney} />
          <ChartTooltip
            cursor={{ strokeWidth: 1 }}
            content={
              <ChartTooltipContent
                labelFormatter={(_, payload) => formatBucketLabel(String(payload?.[0]?.payload?.start), granularity)}
                formatter={(value, name) => (
                  <>
                    <span
                      className="size-2.5 shrink-0 rounded-[2px]"
                      style={{ backgroundColor: `var(--color-${name})` }}
                    />
                    <span className="flex-1 text-muted-foreground">{config[name as keyof typeof config].label}</span>
                    <span className="tabular font-medium text-foreground">{tooltipMoney(Number(value))}</span>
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
              label={isMobile ? undefined : endLabel(key, points.length, lifts[key])}
              {...CHART_DRAW}
            />
          ))}
        </LineChart>
      </ChartContainer>
    </ChartCard>
  );
}

const LABEL_GAP_PX = 14;
const CLOSE_RATIO = 0.1;

function labelLifts(points: SeriesPoint[]): Record<"purchases" | "sales", number> {
  const last = points.at(-1);
  const max = Math.max(...points.flatMap((point) => [point.purchases, point.sales]), 0);

  if (!last || Math.abs(last.purchases - last.sales) >= max * CLOSE_RATIO) {
    return { purchases: 0, sales: 0 };
  }

  return last.purchases >= last.sales ? { purchases: LABEL_GAP_PX, sales: 0 } : { purchases: 0, sales: LABEL_GAP_PX };
}

function endLabel(key: keyof typeof config, count: number, lift: number) {
  return ({ x, y, index }: { x?: number | string; y?: number | string; index?: number }) =>
    index === count - 1 ? (
      <text key={key} x={Number(x) + 8} y={Number(y) - lift} dy={-2} className="fill-muted-foreground text-xs">
        {config[key].label}
      </text>
    ) : (
      <g key={`${key}-${index}`} />
    );
}
