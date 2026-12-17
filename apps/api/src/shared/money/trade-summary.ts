import { toIsoDateTime } from "../date/iso-date.js";
import type { RecordType } from "../prisma/recognized.js";
import { type Amount, sumAmounts } from "./decimal.js";

export type TradeGroup = {
  type: RecordType;
  count: number;
  total: Amount;
  profit: Amount;
  lastOn: Date | null;
};

export function summarizeTrades(groups: TradeGroup[]) {
  const bought = sumAmounts(groups.filter(({ type }) => type === "BUY").map(({ total }) => total));
  const sold = sumAmounts(groups.filter(({ type }) => type !== "BUY").map(({ total }) => total));
  const profit = sumAmounts(groups.map(({ profit }) => profit));
  const last = groups.flatMap(({ lastOn }) => (lastOn ? [lastOn] : [])).sort((a, b) => b.getTime() - a.getTime())[0];

  return {
    totalBought: bought.toFixed(2),
    totalSold: sold.toFixed(2),
    transactions: groups.reduce((count, group) => count + group.count, 0),
    realizedProfit: profit.toFixed(2),
    lastTransactionOn: last ? toIsoDateTime(last) : null,
  };
}
