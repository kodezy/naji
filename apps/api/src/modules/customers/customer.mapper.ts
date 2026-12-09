import type { Customer, CustomerSummary } from "@naji/schemas";

import { toIsoDateTime } from "../../shared/date/iso-date.js";
import { type Amount, sumAmounts } from "../../shared/money/decimal.js";

type CustomerRow = { id: string; name: string; phone: string | null };

export type SummaryGroup = {
  type: "BUY" | "SELL";
  count: number;
  total: Amount;
  profit: Amount;
  lastOn: Date | null;
};

export function toCustomer({ id, name, phone }: CustomerRow): Customer {
  return { id, name, phone };
}

export function toCustomerSummary(row: CustomerRow, groups: SummaryGroup[]): CustomerSummary {
  const bought = sumAmounts(groups.filter(({ type }) => type === "BUY").map(({ total }) => total));
  const sold = sumAmounts(groups.filter(({ type }) => type === "SELL").map(({ total }) => total));
  const profit = sumAmounts(groups.map(({ profit }) => profit));
  const last = groups.flatMap(({ lastOn }) => (lastOn ? [lastOn] : [])).sort((a, b) => b.getTime() - a.getTime())[0];

  return {
    ...toCustomer(row),
    totalBought: bought.toFixed(2),
    totalSold: sold.toFixed(2),
    transactions: groups.reduce((count, group) => count + group.count, 0),
    realizedProfit: profit.toFixed(2),
    lastTransactionOn: last ? toIsoDateTime(last) : null,
  };
}
