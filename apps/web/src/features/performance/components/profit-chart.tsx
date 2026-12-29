import type { Series } from "@naji/schemas";
import { memo, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, XAxis, YAxis } from "recharts";

import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { ChartCard } from "@/features/performance/components/chart-card";
import {
  axisMoney,
  CHART_DRAW,
  CHART_DRAW_STAGGER_MS,
  CHART_HEIGHT_CLASS,
  formatBucketLabel,
  formatTick,
  MOBILE_MARGIN,
  tooltipSigned,
} from "@/features/performance/utils/chart-format";
import { toPoints } from "@/features/performance/utils/series-data";
import { useLocale } from "@/shared/i18n/store";

type ProfitChartProps = { series: Series | undefined; empty: boolean };

export const ProfitChart = memo(function ProfitChart({ series, empty }: ProfitChartProps) {
  const { t } = useTranslation("performance");
  const locale = useLocale();
  const granularity = series?.granularity ?? "day";
  const points = useMemo(() => toPoints(series?.buckets ?? []), [series?.buckets]);
  const withServices = points.some((point) => point.serviceSales > 0);
  const profitKey = withServices ? "assetProfit" : "profit";
  const labels: Record<string, string> = {
    profit: t("profit"),
    assetProfit: t("assets"),
    serviceSales: t("services"),
  };
  const config = {
    [profitKey]: { label: labels[profitKey], color: "var(--chart-profit)" },
    serviceSales: { label: labels.serviceSales, color: "var(--chart-services)" },
  } satisfies ChartConfig;

  return (
    <ChartCard
      title={t("profit")}
      emptyText={t("noActivity")}
      legend={
        withServices
          ? [
              { label: t("assets"), color: "var(--chart-profit)" },
              { label: t("services"), color: "var(--chart-services)" },
            ]
          : undefined
      }
      state={!series ? "loading" : empty ? "empty" : "ready"}
    >
      <ChartContainer config={config} className={CHART_HEIGHT_CLASS}>
        <BarChart data={points} margin={MOBILE_MARGIN} stackOffset="sign">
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
                formatter={(value, name) => (
                  <>
                    {withServices && (
                      <span
                        className="size-2.5 shrink-0 rounded-[2px]"
                        style={{ backgroundColor: `var(--color-${name})` }}
                      />
                    )}
                    <span className="flex-1 text-muted-foreground">{labels[String(name)]}</span>
                    <span className="tabular font-medium text-foreground">{tooltipSigned(Number(value), locale)}</span>
                  </>
                )}
              />
            }
          />
          <Bar dataKey={profitKey} stackId="profit" maxBarSize={28} radius={withServices ? 2 : 4} {...CHART_DRAW}>
            {points.map((point) => (
              <Cell key={point.start} fill={point[profitKey] < 0 ? "var(--chart-loss)" : "var(--chart-profit)"} />
            ))}
          </Bar>
          {withServices && (
            <Bar
              dataKey="serviceSales"
              stackId="profit"
              maxBarSize={28}
              radius={2}
              fill="var(--color-serviceSales)"
              animationBegin={CHART_DRAW_STAGGER_MS}
              {...CHART_DRAW}
            />
          )}
        </BarChart>
      </ChartContainer>
    </ChartCard>
  );
});
