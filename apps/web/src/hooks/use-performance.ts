import {
  profitByCategorySchema,
  profitByGameSchema,
  type RankingMetric,
  seriesSchema,
  topAssetSchema,
  topCustomerSchema,
  totalsSchema,
} from "@naji/schemas";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { z } from "zod";

import { apiFetch } from "@/shared/api/client";
import { searchParams } from "@/shared/api/search-params";
import { FILTER_KEYS, type PerformanceSearch } from "@/shared/filters/search";
import { periodPresets } from "@/shared/format/date";

type Period = { from: string; to: string };

export function usePerformance(
  search: PerformanceSearch,
  customerMetric: RankingMetric = "profit",
  assetMetric: RankingMetric = "profit",
) {
  const period = effectivePeriod(search);
  const filters = searchParams(Object.fromEntries(FILTER_KEYS.map((key) => [key, search[key]])));
  const withPeriod = new URLSearchParams(filters);

  withPeriod.set("from", period.from);
  withPeriod.set("to", period.to);

  const series = new URLSearchParams(withPeriod);
  const customers = new URLSearchParams(withPeriod);
  const assets = new URLSearchParams(withPeriod);

  if (search.granularity) {
    series.set("granularity", search.granularity);
  }

  customers.set("metric", customerMetric);
  assets.set("metric", assetMetric);

  return {
    period,
    summary: usePerformanceQuery("summary", withPeriod, totalsSchema, true),
    series: usePerformanceQuery("series", series, seriesSchema, true),
    topCustomers: usePerformanceQuery("top-customers", customers, topCustomerSchema.array()),
    topAssets: usePerformanceQuery("top-assets", assets, topAssetSchema.array()),
    profitByGame: usePerformanceQuery("profit-by-game", withPeriod, profitByGameSchema.array()),
    profitByCategory: usePerformanceQuery("profit-by-category", withPeriod, profitByCategorySchema.array()),
  };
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
