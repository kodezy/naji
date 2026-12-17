import {
  type RankingMetric,
  seriesSchema,
  topAssetSchema,
  topCategorySchema,
  topCommunitySchema,
  topCustomerSchema,
  topGameSchema,
  totalsSchema,
} from "@naji/schemas";
import { keepPreviousData, type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { z } from "zod";

import { apiFetch } from "@/shared/api/client";
import { searchParams } from "@/shared/api/search-params";
import { FILTER_KEYS, type PerformanceSearch } from "@/shared/filters/search";
import { periodPresets } from "@/shared/format/date";

export type RankingQuery<T> = Pick<
  UseQueryResult<{ rows: T[]; metric: RankingMetric; gameId: string | undefined }>,
  "data" | "isPlaceholderData" | "isError" | "isFetching" | "refetch"
>;

type Period = { from: string; to: string };

type RankingMetrics = {
  customers: RankingMetric;
  communities: RankingMetric;
  assets: RankingMetric;
  games: RankingMetric;
  categories: RankingMetric;
};

export function usePerformance(search: PerformanceSearch, metrics: RankingMetrics) {
  const period = effectivePeriod(search);
  const granularity = search.granularity ?? "day";
  const filters = searchParams(Object.fromEntries(FILTER_KEYS.map((key) => [key, search[key]])));
  const withPeriod = new URLSearchParams(filters);

  withPeriod.set("from", period.from);
  withPeriod.set("to", period.to);

  const series = new URLSearchParams(withPeriod);

  series.set("granularity", granularity);

  return {
    period,
    granularity,
    summary: usePerformanceQuery("summary", withPeriod, totalsSchema),
    series: usePerformanceQuery("series", series, seriesSchema),
    topCustomers: useRanking("top-customers", withPeriod, metrics.customers, topCustomerSchema),
    topCommunities: useRanking("top-communities", withPeriod, metrics.communities, topCommunitySchema),
    topAssets: useRanking("top-assets", withPeriod, metrics.assets, topAssetSchema),
    topGames: useRanking("top-games", withPeriod, metrics.games, topGameSchema),
    topCategories: useRanking("top-categories", withPeriod, metrics.categories, topCategorySchema),
  };
}

function useRanking<T>(
  path: string,
  withPeriod: URLSearchParams,
  metric: RankingMetric,
  rowSchema: z.ZodType<T>,
): RankingQuery<T> {
  const params = new URLSearchParams(withPeriod);
  const gameId = params.get("gameId") ?? undefined;
  const schema = rowSchema.array().transform((rows) => ({ rows, metric, gameId }));

  params.set("metric", metric);

  return usePerformanceQuery(path, params, schema);
}

function effectivePeriod(search: Pick<PerformanceSearch, "from" | "to">, today = new Date()): Period {
  if (search.from && search.to) {
    return { from: search.from, to: search.to };
  }

  const month = periodPresets(today).find((preset) => preset.id === "thisMonth");

  return { from: month?.from ?? "", to: month?.to ?? "" };
}

function usePerformanceQuery<T>(path: string, params: URLSearchParams, schema: z.ZodType<T>) {
  return useQuery({
    queryKey: ["performance", path, params.toString()],
    queryFn: async () => schema.parse(await apiFetch<unknown>(`/api/performance/${path}?${params}`)),
    placeholderData: keepPreviousData,
  });
}
