import type {
  AssetRankingMetric,
  Bucket,
  Granularity,
  RankingMetric,
  Series,
  ServiceStatus,
  ServicesOverview,
  TopAsset,
  TopCategory,
  TopCommunity,
  TopCustomer,
  TopGame,
  TopService,
  TopServiceCategory,
  Totals,
} from "@naji/schemas";

import { type Amount, Decimal, sumAmounts } from "../../shared/money/decimal.js";
import type { RecordType } from "../../shared/money/trade-summary.js";
import { bucketStart } from "./buckets.js";

const ZERO = new Decimal(0);

type TotalsGroup = {
  type: RecordType;
  total: Amount;
  profit: Amount;
};

type SeriesGroup = {
  occurredOn: Date;
  type: RecordType;
  total: Amount;
  profit: Amount;
};

type CustomerGroup = {
  customerId: string;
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
  profit: Amount;
  total: Amount;
};

type FinishedService = { status: ServiceStatus };

type ServiceGroup = Omit<TopService, "value" | "transactions"> & { total: Amount };

export function toTotals(groups: TotalsGroup[]): Totals {
  const totalPurchases = sumAmounts(groups.filter(({ type }) => type === "BUY").map(({ total }) => total));
  const totalSales = sumAmounts(groups.filter(({ type }) => type !== "BUY").map(({ total }) => total));
  const realizedProfit = sumAmounts(groups.map(({ profit }) => profit));

  return {
    totalPurchases: money(totalPurchases),
    totalSales: money(totalSales),
    realizedProfit: money(realizedProfit),
    balance: money(totalSales.minus(totalPurchases)),
  };
}

export function toSeries(granularity: Granularity, starts: string[], groups: SeriesGroup[]): Series {
  const sums = new Map(
    starts.map((start) => [start, { purchases: ZERO, sales: ZERO, serviceSales: ZERO, profit: ZERO }]),
  );

  for (const group of groups) {
    const entry = sums.get(bucketStart(group.occurredOn, granularity));

    if (!entry) {
      continue;
    }

    if (group.type === "BUY") {
      entry.purchases = entry.purchases.plus(group.total?.toString() ?? 0);
    } else {
      entry.sales = entry.sales.plus(group.total?.toString() ?? 0);
    }

    if (group.type === "SERVICE") {
      entry.serviceSales = entry.serviceSales.plus(group.total?.toString() ?? 0);
    }

    entry.profit = entry.profit.plus(group.profit?.toString() ?? 0);
  }

  let cumulative = ZERO;
  let cumulativeAssetSales = ZERO;
  let cumulativeAssetProfit = ZERO;

  const buckets = Array.from(sums, ([start, entry]): Bucket => {
    const assetSales = entry.sales.minus(entry.serviceSales);
    const assetProfit = entry.profit.minus(entry.serviceSales);

    cumulative = cumulative.plus(entry.profit);
    cumulativeAssetSales = cumulativeAssetSales.plus(assetSales);
    cumulativeAssetProfit = cumulativeAssetProfit.plus(assetProfit);

    return {
      start,
      purchases: money(entry.purchases),
      sales: money(entry.sales),
      serviceSales: money(entry.serviceSales),
      profit: money(entry.profit),
      cumulativeProfit: money(cumulative),
      margin: percentOf(cumulativeAssetProfit, cumulativeAssetSales)?.toFixed(2) ?? null,
      roi: roiOf(cumulativeAssetProfit, cumulativeAssetSales)?.toFixed(2) ?? null,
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
    .filter((group) => metric === "sales" || group.profit !== null)
    .map((group) => ({
      customerId: group.customerId,
      name: names.get(group.customerId) ?? "",
      amount: new Decimal((metric === "profit" ? group.profit : group.total)?.toString() ?? 0),
    }))
    .sort((a, b) => b.amount.comparedTo(a.amount) || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map(({ amount, ...row }) => ({ ...row, value: money(amount) }));
}

export function toTopCommunities(
  groups: CustomerGroup[],
  memberships: { customerId: string; communityId: string; name: string }[],
  metric: RankingMetric,
  limit: number,
): TopCommunity[] {
  const byCustomer = new Map(groups.map((group) => [group.customerId, group]));
  const communities = new Map<string, { name: string; groups: CustomerGroup[] }>();

  for (const { customerId, communityId, name } of memberships) {
    const group = byCustomer.get(customerId);

    if (group) {
      communities.set(communityId, { name, groups: [...(communities.get(communityId)?.groups ?? []), group] });
    }
  }

  return [...communities]
    .filter(([, { groups }]) => metric === "sales" || groups.some(({ profit }) => profit !== null))
    .map(([communityId, { name, groups }]) => ({
      communityId,
      name,
      amount: sumAmounts(groups.map(({ profit, total }) => (metric === "profit" ? profit : total))),
    }))
    .sort((a, b) => b.amount.comparedTo(a.amount) || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map(({ amount, ...row }) => ({ ...row, value: money(amount) }));
}

export function toTopAssets(
  groups: AssetGroup[],
  assets: Map<string, Pick<TopAsset, "name" | "category" | "gameId" | "game">>,
  metric: AssetRankingMetric,
  limit: number,
): TopAsset[] {
  return groups
    .filter((group) => metric === "sales" || group.profit !== null)
    .flatMap((group) => {
      const asset = assets.get(group.assetId);
      const profit = new Decimal(group.profit?.toString() ?? 0);
      const amount = assetRankingAmount(profit, new Decimal(group.total?.toString() ?? 0), metric);

      return asset && amount ? [{ ...asset, assetId: group.assetId, amount, profit }] : [];
    })
    .sort((a, b) => b.amount.comparedTo(a.amount) || a.name.localeCompare(b.name) || a.assetId.localeCompare(b.assetId))
    .slice(0, limit)
    .map(({ amount, profit, ...row }) => ({ ...row, value: money(amount), profit: money(profit) }));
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

export function toTopCategories(groups: CategoryGroup[], metric: AssetRankingMetric, limit: number): TopCategory[] {
  const totals = new Map<string, { profit: Decimal; sales: Decimal; hasSales: boolean; categoryIds: Set<string> }>();

  for (const { name, categoryId, type, profit, total } of groups) {
    const current = totals.get(name) ?? { profit: ZERO, sales: ZERO, hasSales: false, categoryIds: new Set<string>() };

    current.categoryIds.add(categoryId);

    if (type === "SELL") {
      current.profit = current.profit.plus(profit?.toString() ?? 0);
      current.sales = current.sales.plus(total?.toString() ?? 0);
      current.hasSales = true;
    }

    totals.set(name, current);
  }

  return [...totals]
    .filter(([, { hasSales }]) => hasSales)
    .flatMap(([name, { profit, sales, categoryIds }]) => {
      const amount = assetRankingAmount(profit, sales, metric);

      return amount ? [{ name, amount, profit, categoryIds }] : [];
    })
    .sort((a, b) => b.amount.comparedTo(a.amount) || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map(({ name, amount, profit, categoryIds }) => ({
      name,
      value: money(amount),
      profit: money(profit),
      categoryIds: [...categoryIds].sort(),
    }));
}

export function toTopServices(groups: ServiceGroup[], limit: number): TopService[] {
  const totals = new Map<string, { row: Omit<ServiceGroup, "total">; amount: Decimal; transactions: number }>();

  for (const { total, ...row } of groups) {
    const current = totals.get(row.serviceId) ?? { row, amount: ZERO, transactions: 0 };

    totals.set(row.serviceId, {
      row,
      amount: current.amount.plus(total?.toString() ?? 0),
      transactions: current.transactions + 1,
    });
  }

  return [...totals.values()]
    .sort(
      (a, b) =>
        b.amount.comparedTo(a.amount) ||
        a.row.name.localeCompare(b.row.name) ||
        a.row.serviceId.localeCompare(b.row.serviceId),
    )
    .slice(0, limit)
    .map(({ row, amount, transactions }) => ({ ...row, value: money(amount), transactions }));
}

export function toTopServiceCategories(groups: ServiceGroup[], limit: number): TopServiceCategory[] {
  const totals = new Map<string, { amount: Decimal; serviceCategoryIds: Set<string> }>();

  for (const { category, serviceCategoryId, total } of groups) {
    const current = totals.get(category) ?? { amount: ZERO, serviceCategoryIds: new Set<string>() };

    current.serviceCategoryIds.add(serviceCategoryId);
    current.amount = current.amount.plus(total?.toString() ?? 0);
    totals.set(category, current);
  }

  return [...totals]
    .sort(([nameA, a], [nameB, b]) => b.amount.comparedTo(a.amount) || nameA.localeCompare(nameB))
    .slice(0, limit)
    .map(([name, { amount, serviceCategoryIds }]) => ({
      name,
      value: money(amount),
      serviceCategoryIds: [...serviceCategoryIds].sort(),
    }));
}

export function toServicesOverview(inProgress: number, finished: FinishedService[]): ServicesOverview {
  const completed = finished.filter(({ status }) => status === "COMPLETED").length;

  return { inProgress, completed, canceled: finished.length - completed };
}

function assetRankingAmount(profit: Decimal, sales: Decimal, metric: AssetRankingMetric): Decimal | null {
  switch (metric) {
    case "profit":
      return profit;
    case "sales":
      return sales;
    case "roi":
      return roiOf(profit, sales);
  }
}

function roiOf(profit: Decimal, sales: Decimal): Decimal | null {
  return percentOf(profit, sales.minus(profit));
}

function percentOf(numerator: Decimal, denominator: Decimal): Decimal | null {
  return denominator.lte(0) ? null : numerator.div(denominator).times(100);
}

function money(value: Decimal): string {
  return value.toFixed(2);
}
