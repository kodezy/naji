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
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { z } from "zod";

import { apiFetch } from "@/shared/api/client";
import { searchParams } from "@/shared/api/search-params";
import { FILTER_KEYS, type PerformanceSearch } from "@/shared/filters/search";
import { periodPresets } from "@/shared/format/date";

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
    summary: usePerformanceQuery("summary", withPeriod, totalsSchema, true),
    series: usePerformanceQuery("series", series, seriesSchema, true),
    topCustomers: usePerformanceQuery(
      "top-customers",
      withMetric(withPeriod, metrics.customers),
      topCustomerSchema.array(),
    ),
    topCommunities: usePerformanceQuery(
      "top-communities",
      withMetric(withPeriod, metrics.communities),
      topCommunitySchema.array(),
    ),
    topAssets: usePerformanceQuery("top-assets", withMetric(withPeriod, metrics.assets), topAssetSchema.array()),
    topGames: usePerformanceQuery("top-games", withMetric(withPeriod, metrics.games), topGameSchema.array()),
    topCategories: usePerformanceQuery(
      "top-categories",
      withMetric(withPeriod, metrics.categories),
      topCategorySchema.array(),
    ),
  };
}

function withMetric(withPeriod: URLSearchParams, metric: RankingMetric): URLSearchParams {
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

function usePerformanceQuery<T>(path: string, params: URLSearchParams, schema: z.ZodType<T>, keepPrevious = false) {
  return useQuery({
    queryKey: ["performance", path, params.toString()],
    queryFn: async () => schema.parse(await apiFetch<unknown>(`/api/performance/${path}?${params}`)),
    placeholderData: keepPrevious ? keepPreviousData : undefined,
  });
}
