import {
  type AssetRankingMetric,
  type RankingMetric,
  seriesSchema,
  servicesOverviewSchema,
  type Totals,
  topAssetSchema,
  topCategorySchema,
  topCommunitySchema,
  topCustomerSchema,
  topGameSchema,
  topServiceCategorySchema,
  topServiceSchema,
  totalsSchema,
} from "@naji/schemas";
import { keepPreviousData, usePrefetchQuery, useQuery } from "@tanstack/react-query";
import type { z } from "zod";

import { apiFetch } from "@/shared/api/client";
import { searchParams } from "@/shared/api/search-params";
import { PERFORMANCE_FILTER_KEYS, type PerformanceSearch } from "@/shared/filters/search";
import { type Period, periodPresets, previousPeriod } from "@/shared/format/date";

export type Summary = {
  current: Totals;
  previous: { totals: Totals; period: Period; otherYear: boolean } | null;
};

type RankingMetrics = {
  customers: RankingMetric;
  assets: AssetRankingMetric;
  games: RankingMetric;
};

export function usePerformance(search: PerformanceSearch, metrics: RankingMetrics) {
  const period = effectivePeriod(search);
  const granularity = search.granularity ?? "day";
  const filters = searchParams(Object.fromEntries(PERFORMANCE_FILTER_KEYS.map((key) => [key, search[key]])));
  const withPeriod = withDates(filters, period);
  const series = new URLSearchParams(withPeriod);

  series.set("granularity", granularity);

  return {
    period,
    granularity,
    summary: useSummaryQuery(filters, period),
    series: useLiveQuery("series", series, seriesSchema),
    topCustomers: useRankingQuery("top-customers", withPeriod, metrics.customers, topCustomerSchema.array()),
    topCommunities: useRankingQuery("top-communities", withPeriod, metrics.customers, topCommunitySchema.array()),
    topAssets: useAssetRankingQuery("top-assets", withPeriod, metrics.assets, topAssetSchema.array()),
    topGames: useRankingQuery("top-games", withPeriod, metrics.games, topGameSchema.array()),
    topCategories: useAssetRankingQuery("top-categories", withPeriod, metrics.assets, topCategorySchema.array()),
    topServices: usePerformanceQuery("top-services", withPeriod, topServiceSchema.array()),
    topServiceCategories: usePerformanceQuery("top-service-categories", withPeriod, topServiceCategorySchema.array()),
  };
}

export function useServicesOverview(search: PerformanceSearch) {
  const params = searchParams(
    Object.fromEntries(([...PERFORMANCE_FILTER_KEYS, "q", "from", "to"] as const).map((key) => [key, search[key]])),
  );

  return useLiveQuery("services-overview", params, servicesOverviewSchema);
}

function useSummaryQuery(filters: URLSearchParams, period: Period) {
  const current = withDates(filters, period);
  const comparedPeriod = previousPeriod(period, new Date());

  return useQuery({
    queryKey: ["performance", "summary", current.toString(), comparedPeriod],
    queryFn: async (): Promise<Summary> => {
      if (!comparedPeriod) {
        return { current: await fetchPerformance("summary", current, totalsSchema), previous: null };
      }

      const [totals, comparedTotals] = await Promise.all([
        fetchPerformance("summary", current, totalsSchema),
        fetchPerformance("summary", withDates(filters, comparedPeriod), totalsSchema),
      ]);
      const otherYear = comparedPeriod.from.slice(0, 4) !== period.from.slice(0, 4);

      return { current: totals, previous: { totals: comparedTotals, period: comparedPeriod, otherYear } };
    },
    placeholderData: keepPreviousData,
  });
}

function useRankingQuery<T>(path: string, withPeriod: URLSearchParams, metric: RankingMetric, schema: z.ZodType<T>) {
  const other: RankingMetric = metric === "profit" ? "sales" : "profit";

  usePrefetchQuery(performanceQuery(path, withMetric(withPeriod, other), schema));

  return usePerformanceQuery(path, withMetric(withPeriod, metric), schema);
}

function useAssetRankingQuery<T>(
  path: string,
  withPeriod: URLSearchParams,
  metric: AssetRankingMetric,
  schema: z.ZodType<T>,
) {
  usePrefetchQuery(performanceQuery(path, withMetric(withPeriod, "profit"), schema));
  usePrefetchQuery(performanceQuery(path, withMetric(withPeriod, "sales"), schema));
  usePrefetchQuery(performanceQuery(path, withMetric(withPeriod, "roi"), schema));

  return usePerformanceQuery(path, withMetric(withPeriod, metric), schema);
}

function withDates(filters: URLSearchParams, { from, to }: Period): URLSearchParams {
  const params = new URLSearchParams(filters);

  params.set("from", from);
  params.set("to", to);

  return params;
}

function withMetric(withPeriod: URLSearchParams, metric: AssetRankingMetric): URLSearchParams {
  const params = new URLSearchParams(withPeriod);

  params.set("metric", metric);

  return params;
}

function effectivePeriod(search: Pick<PerformanceSearch, "from" | "to">, today = new Date()): Period {
  if (search.from && search.to) {
    return { from: search.from, to: search.to };
  }

  const month = periodPresets(today).find((preset) => preset.id === "thisMonth");

  return { from: month?.from ?? "", to: month?.to ?? "" };
}

function useLiveQuery<T>(path: string, params: URLSearchParams, schema: z.ZodType<T>) {
  return useQuery({ ...performanceQuery(path, params, schema), placeholderData: keepPreviousData });
}

function usePerformanceQuery<T>(path: string, params: URLSearchParams, schema: z.ZodType<T>) {
  return useQuery(performanceQuery(path, params, schema));
}

function performanceQuery<T>(path: string, params: URLSearchParams, schema: z.ZodType<T>) {
  return {
    queryKey: ["performance", path, params.toString()],
    queryFn: () => fetchPerformance(path, params, schema),
  };
}

async function fetchPerformance<T>(path: string, params: URLSearchParams, schema: z.ZodType<T>): Promise<T> {
  return schema.parse(await apiFetch<unknown>(`/api/performance/${path}?${params}`));
}
