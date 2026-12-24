import type { Totals } from "@naji/schemas";

type Change = { unit: "percent" | "money"; value: number };

export function indicatorChange(indicator: keyof Totals, current: Totals, previous: Totals): Change | null {
  const now = Number(current[indicator]);
  const before = Number(previous[indicator]);

  if (Number(previous.totalPurchases) === 0 && Number(previous.totalSales) === 0) {
    return null;
  }

  if (indicator === "balance" || (indicator === "realizedProfit" && before <= 0)) {
    return { unit: "money", value: Math.round((now - before) * 100) / 100 };
  }

  return before > 0 ? { unit: "percent", value: Math.round(((now - before) / before) * 100) } : null;
}
