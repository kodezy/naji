import {
  type AssetRankingMetric,
  type RankingMetric,
  seriesSchema,
  servicesOverviewSchema,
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
import { periodPresets } from "@/shared/format/date";

type Period = { from: string; to: string };

type RankingMetrics = {
  customers: RankingMetric;
  assets: AssetRankingMetric;
  games: RankingMetric;
};

export function usePerformance(search: PerformanceSearch, metrics: RankingMetrics) {
  const period = effectivePeriod(search);
  const granularity = search.granularity ?? "day";
  const filters = searchParams(Object.fromEntries(PERFORMANCE_FILTER_KEYS.map((key) => [key, search[key]])));
  const withPeriod = new URLSearchParams(filters);

  withPeriod.set("from", period.from);
  withPeriod.set("to", period.to);

  const series = new URLSearchParams(withPeriod);

  series.set("granularity", granularity);

  return {
    period,
    granularity,
    summary: useLiveQuery("summary", withPeriod, totalsSchema),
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
    queryFn: async () => schema.parse(await apiFetch<unknown>(`/api/performance/${path}?${params}`)),
  };
}
