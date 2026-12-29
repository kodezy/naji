import type { Series } from "@naji/schemas";
import { memo, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";

import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { ChartCard } from "@/features/performance/components/chart-card";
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
} from "@/features/performance/utils/chart-format";
import { endLabelsFit, toPoints } from "@/features/performance/utils/series-data";
import { useIsMobile } from "@/hooks/use-mobile";
import { useLocale } from "@/shared/i18n/store";

type PurchasesSalesChartProps = { series: Series | undefined; empty: boolean };

export const PurchasesSalesChart = memo(function PurchasesSalesChart({ series, empty }: PurchasesSalesChartProps) {
  const { t } = useTranslation("performance");
  const locale = useLocale();
  const isMobile = useIsMobile();
  const granularity = series?.granularity ?? "day";
  const points = useMemo(() => toPoints(series?.buckets ?? []), [series?.buckets]);
  const showLabels = !isMobile && endLabelsFit(points);
  const config = {
    purchases: { label: t("purchases"), color: "var(--chart-purchases)" },
    sales: { label: t("sales"), color: "var(--chart-sales)" },
  } satisfies ChartConfig;

  return (
    <ChartCard
      title={t("purchasesAndSales")}
      emptyText={t("noActivity")}
      legend={[
        { label: t("purchases"), color: config.purchases.color },
        { label: t("sales"), color: config.sales.color },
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
              label={showLabels ? endLabel(key, points.length, config[key].label) : undefined}
              {...CHART_DRAW}
            />
          ))}
        </LineChart>
      </ChartContainer>
    </ChartCard>
  );
});

function endLabel(key: "purchases" | "sales", count: number, label: string) {
  return ({ x, y, index }: { x?: number | string; y?: number | string; index?: number }) =>
    index === count - 1 ? (
      <text key={key} x={Number(x) + 8} y={Number(y)} dy={4} className="fill-muted-foreground text-xs">
        {label}
      </text>
    ) : (
      <g key={`${key}-${index}`} />
    );
}
