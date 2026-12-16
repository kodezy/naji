import type {
  Bucket,
  Granularity,
  RankingMetric,
  Series,
  TopAsset,
  TopCategory,
  TopCustomer,
  TopGame,
  Totals,
} from "@naji/schemas";

import { toIsoDate } from "../../shared/date/iso-date.js";
import { type Amount, Decimal, sumAmounts } from "../../shared/money/decimal.js";

type TotalsGroup = {
  type: "BUY" | "SELL";
  count: number;
  total: Amount;
  profit: Amount;
};

type SeriesGroup = {
  occurredOn: Date;
  type: "BUY" | "SELL";
  total: Amount;
  profit: Amount;
};

type CustomerGroup = {
  customerId: string;
  count: number;
  total: Amount;
  profit: Amount;
};

type AssetGroup = {
  assetId: string;
  profit: Amount;
  total: Amount;
};

type GameGroup = {
  gameId: string;
  value: Amount;
};

type CategoryGroup = {
  categoryId: string;
  name: string;
  type: "BUY" | "SELL";
  value: Amount;
};

const ZERO = new Decimal(0);

export function toTotals(groups: TotalsGroup[]): Totals {
  const totalPurchases = sumAmounts(groups.filter(({ type }) => type === "BUY").map(({ total }) => total));
  const totalSales = sumAmounts(groups.filter(({ type }) => type === "SELL").map(({ total }) => total));
  const realizedProfit = sumAmounts(groups.map(({ profit }) => profit));

  return {
    totalPurchases: money(totalPurchases),
    totalSales: money(totalSales),
    realizedProfit: money(realizedProfit),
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
    const entry = sums.get(startOf(toIsoDate(group.occurredOn)));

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

    const cost = entry.sales.minus(entry.profit);

    return {
      start,
      purchases: money(entry.purchases),
      sales: money(entry.sales),
      profit: money(entry.profit),
      cumulativeProfit: money(cumulative),
      margin: percentOf(entry.profit, entry.sales),
      roi: percentOf(entry.profit, cost),
    };
  });

  return { granularity, buckets };
}

export function toTopCustomers(
  groups: CustomerGroup[],
  names: Map<string, string>,
  metric: RankingMetric,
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
  assets: Map<string, Pick<TopAsset, "name" | "category" | "gameId" | "game">>,
  metric: RankingMetric,
  limit: number,
): TopAsset[] {
  return groups
    .filter((group) => metric === "volume" || group.profit !== null)
    .flatMap((group) => {
      const asset = assets.get(group.assetId);

      return asset
        ? [
            {
              ...asset,
              assetId: group.assetId,
              amount: new Decimal((metric === "profit" ? group.profit : group.total)?.toString() ?? 0),
            },
          ]
        : [];
    })
    .sort((a, b) => b.amount.comparedTo(a.amount) || a.name.localeCompare(b.name) || a.assetId.localeCompare(b.assetId))
    .slice(0, limit)
    .map(({ amount, ...row }) => ({ ...row, value: money(amount) }));
}

export function toTopGames(groups: GameGroup[], names: Map<string, string>, limit: number): TopGame[] {
  return groups
    .flatMap(({ gameId, value }) => {
      const name = names.get(gameId);

      return name === undefined ? [] : [{ gameId, name, amount: new Decimal(value?.toString() ?? 0) }];
    })
    .sort((a, b) => b.amount.comparedTo(a.amount) || a.name.localeCompare(b.name) || a.gameId.localeCompare(b.gameId))
    .slice(0, limit)
    .map(({ amount, ...row }) => ({ ...row, value: money(amount) }));
}

export function toTopCategories(groups: CategoryGroup[], limit: number): TopCategory[] {
  const totals = new Map<string, { amount: Decimal; hasSales: boolean; categoryIds: Set<string> }>();

  for (const { name, categoryId, type, value } of groups) {
    const current = totals.get(name) ?? { amount: ZERO, hasSales: false, categoryIds: new Set<string>() };

    current.categoryIds.add(categoryId);

    if (type === "SELL") {
      current.amount = current.amount.plus(value?.toString() ?? 0);
      current.hasSales = true;
    }

    totals.set(name, current);
  }

  return [...totals]
    .filter(([, { hasSales }]) => hasSales)
    .map(([name, { amount, categoryIds }]) => ({ name, amount, categoryIds }))
    .sort((a, b) => b.amount.comparedTo(a.amount) || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map(({ name, amount, categoryIds }) => ({ name, value: money(amount), categoryIds: [...categoryIds].sort() }));
}

function percentOf(numerator: Decimal, denominator: Decimal): string | null {
  return denominator.lte(0) ? null : money(numerator.div(denominator).times(100));
}

function money(value: Decimal): string {
  return value.toFixed(2);
}
