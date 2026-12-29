import { describe, expect, it } from "vitest";

import { indicatorChange } from "@/features/performance/utils/comparison";

const totals = (totalPurchases: string, totalSales: string, realizedProfit: string, balance: string) => ({
  totalPurchases,
  totalSales,
  realizedProfit,
  balance,
});

const current = totals("120.00", "300.00", "90.00", "180.00");

describe("indicatorChange", () => {
  it.each([
    ["totalPurchases", { unit: "percent", value: 20 }],
    ["totalSales", { unit: "percent", value: 50 }],
    ["realizedProfit", { unit: "percent", value: -10 }],
    ["balance", { unit: "money", value: 80 }],
  ] as const)("compares %s with the previous period", (indicator, change) => {
    expect(indicatorChange(indicator, current, totals("100.00", "200.00", "100.00", "100.00"))).toEqual(change);
  });

  it.each(["-30.00", "0.00"])("shows profit as an amount when the previous one was %s", (profit) => {
    expect(indicatorChange("realizedProfit", current, totals("100.00", "0.00", profit, "-100.00"))).toEqual({
      unit: "money",
      value: 90 - Number(profit),
    });
  });

  it("has no change for an indicator that was zero, or when the previous period had no activity", () => {
    expect(indicatorChange("totalSales", current, totals("100.00", "0.00", "0.00", "-100.00"))).toBeNull();
    expect(indicatorChange("balance", current, totals("0.00", "0.00", "0.00", "0.00"))).toBeNull();
  });
});
