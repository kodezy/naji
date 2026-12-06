import type {
  Bucket,
  CustomerMetric,
  Granularity,
  InventoryItem,
  Series,
  TopAsset,
  TopCustomer,
  Totals,
} from "@naji/schemas";

import { Decimal } from "../../shared/money/decimal.js";

type Amount = { toString(): string } | null;

export type TotalsGroup = {
  type: "BUY" | "SELL";
  count: number;
  total: Amount;
  profit: Amount;
};

export type SeriesGroup = {
  occurredOn: Date;
  type: "BUY" | "SELL";
  total: Amount;
  profit: Amount;
};

export type CustomerGroup = {
  customerId: string;
  count: number;
  total: Amount;
  profit: Amount;
};

export type AssetGroup = {
  assetId: string;
  profit: Amount;
  total: Amount;
};

export type StockRow = {
  assetId: string;
  quantity: bigint;
  cost: Amount;
  asset: { name: string; category: { name: string } };
};

const ZERO = new Decimal(0);

export function toTotals(groups: TotalsGroup[]): Totals {
  return {
    totalPurchases: money(sum(groups.filter(({ type }) => type === "BUY").map(({ total }) => total))),
    totalSales: money(sum(groups.filter(({ type }) => type === "SELL").map(({ total }) => total))),
    realizedProfit: money(sum(groups.map(({ profit }) => profit))),
    transactions: groups.reduce((count, group) => count + group.count, 0),
  };
}

export function toSeries(
  granularity: Granularity,
  starts: string[],
  groups: SeriesGroup[],
  startOf: (date: string) => string,
): Series {
  const sums = new Map(starts.map((start) => [start, { purchases: ZERO, sales: ZERO, profit: ZERO }]));

  for (const group of groups) {
    const entry = sums.get(startOf(group.occurredOn.toISOString().slice(0, 10)));

    if (!entry) {
      continue;
    }

    if (group.type === "BUY") {
      entry.purchases = entry.purchases.plus(group.total?.toString() ?? 0);
    } else {
      entry.sales = entry.sales.plus(group.total?.toString() ?? 0);
    }

    entry.profit = entry.profit.plus(group.profit?.toString() ?? 0);
  }

  let cumulative = ZERO;

  const buckets = starts.map((start): Bucket => {
    const entry = sums.get(start) ?? { purchases: ZERO, sales: ZERO, profit: ZERO };

    cumulative = cumulative.plus(entry.profit);

    return {
      start,
      purchases: money(entry.purchases),
      sales: money(entry.sales),
      profit: money(entry.profit),
      cumulativeProfit: money(cumulative),
    };
  });

  return { granularity, buckets };
}

export function toTopCustomers(
  groups: CustomerGroup[],
  names: Map<string, string>,
  metric: CustomerMetric,
  limit: number,
): TopCustomer[] {
  return groups
    .filter((group) => metric === "volume" || group.profit !== null)
    .map((group) => ({
      customerId: group.customerId,
      name: names.get(group.customerId) ?? "",
      amount: new Decimal((metric === "profit" ? group.profit : group.total)?.toString() ?? 0),
      transactions: group.count,
    }))
    .sort((a, b) => b.amount.comparedTo(a.amount) || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map(({ amount, ...row }) => ({ ...row, value: money(amount) }));
}

export function toTopAssets(
  groups: AssetGroup[],
  assets: Map<string, { name: string; category: string }>,
  metric: CustomerMetric,
  limit: number,
): TopAsset[] {
  return groups
    .filter((group) => metric === "volume" || group.profit !== null)
    .map((group) => ({
      assetId: group.assetId,
      name: assets.get(group.assetId)?.name ?? "",
      category: assets.get(group.assetId)?.category ?? "",
      amount: new Decimal((metric === "profit" ? group.profit : group.total)?.toString() ?? 0),
    }))
    .sort((a, b) => b.amount.comparedTo(a.amount) || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map(({ amount, ...row }) => ({ ...row, value: money(amount) }));
}

export function toInventory(stocks: StockRow[]): InventoryItem[] {
  const byAsset = new Map<string, { name: string; category: string; quantity: bigint; cost: Decimal }>();

  for (const stock of stocks) {
    const entry = byAsset.get(stock.assetId) ?? {
      name: stock.asset.name,
      category: stock.asset.category.name,
      quantity: 0n,
      cost: ZERO,
    };

    entry.quantity += stock.quantity;
    entry.cost = entry.cost.plus(stock.cost?.toString() ?? 0);
    byAsset.set(stock.assetId, entry);
  }

  return [...byAsset.entries()]
    .map(([assetId, { name, category, quantity, cost }]) => ({
      assetId,
      name,
      category,
      quantity: Number(quantity),
      cost: money(cost),
      averageCost: quantity > 0n ? money(cost.dividedBy(quantity.toString())) : null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function sum(values: Amount[]): Decimal {
  return values.reduce<Decimal>((total, value) => (value ? total.plus(value.toString()) : total), ZERO);
}

function money(value: Decimal): string {
  return value.toFixed(2);
}
