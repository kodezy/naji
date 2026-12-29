import type { Totals } from "@naji/schemas";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Skeleton } from "@/components/ui/skeleton";
import type { Summary } from "@/features/performance/api/use-performance";
import { indicatorChange } from "@/features/performance/utils/comparison";
import { cn } from "@/shared/cn";
import { useFormat } from "@/shared/i18n/use-format";

type StatComparisonProps = { indicator: keyof Totals; summary: Summary | undefined };

export function StatComparison({ indicator, summary }: StatComparisonProps) {
  const { t } = useTranslation("performance");
  const { money, wholePercent, shortPeriod } = useFormat();

  if (!summary) {
    return <Skeleton className="h-4 w-24" />;
  }

  if (!summary.previous) {
    return null;
  }

  const { totals, period, otherYear } = summary.previous;
  const change = indicatorChange(indicator, summary.current, totals);
  const value = change?.value ?? 0;
  const size = Math.abs(value);
  const Arrow = value > 0 ? ArrowUp : ArrowDown;
  const judged = indicator !== "totalPurchases";

  return (
    <p className="flex flex-wrap gap-x-1 text-xs text-muted-foreground">
      <span
        className={cn(
          "tabular inline-flex items-center gap-0.5 font-medium whitespace-nowrap",
          change && "text-foreground",
          judged && value > 0 && "text-profit",
          judged && value < 0 && "text-loss",
        )}
      >
        {value !== 0 && (
          <>
            <Arrow className="size-3" aria-hidden />
            <span className="sr-only">{t(value > 0 ? "increase" : "decrease")}</span>
          </>
        )}
        {!change ? "—" : change.unit === "percent" ? wholePercent(size) : money(size.toFixed(2))}
      </span>
      <span className="whitespace-nowrap">{t("versus", { period: shortPeriod(period, otherYear) })}</span>
    </p>
  );
}
