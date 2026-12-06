import {
  type CustomerMetric,
  inventoryItemSchema,
  seriesSchema,
  topAssetSchema,
  topCustomerSchema,
  totalsSchema,
} from "@naji/schemas";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { z } from "zod";

import { apiFetch } from "@/shared/api/client";
import { type DashboardSearch, FILTER_KEYS } from "@/shared/filters/search";
import { periodPresets } from "@/shared/format/date";

export type Period = { from: string; to: string };

function effectivePeriod(search: Pick<DashboardSearch, "from" | "to">, today = new Date()): Period {
  if (search.from && search.to) {
    return { from: search.from, to: search.to };
  }

  const month = periodPresets(today).find((preset) => preset.id === "thisMonth");

  return { from: month?.from ?? "", to: month?.to ?? "" };
}

function filterParams(search: DashboardSearch): URLSearchParams {
  const params = new URLSearchParams();

  for (const key of FILTER_KEYS) {
    const value = search[key];

    if (value !== undefined) {
      params.set(key, value);
    }
  }

  return params;
}

function useDashboardQuery<T>(name: string, path: string, params: URLSearchParams, schema: z.ZodType<T>) {
  return useQuery({
    queryKey: ["dashboard", name, params.toString()],
    queryFn: async () => schema.parse(await apiFetch<unknown>(`/api/dashboard/${path}?${params}`)),
    placeholderData: keepPreviousData,
  });
}

export function useDashboard(
  search: DashboardSearch,
  customerMetric: CustomerMetric = "profit",
  assetMetric: CustomerMetric = "profit",
) {
  const period = effectivePeriod(search);
  const filters = filterParams(search);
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
    summary: useDashboardQuery("summary", "summary", withPeriod, totalsSchema),
    series: useDashboardQuery("series", "series", series, seriesSchema),
    topCustomers: useDashboardQuery("top-customers", "top-customers", customers, topCustomerSchema.array()),
    topAssets: useDashboardQuery("top-assets", "top-assets", assets, topAssetSchema.array()),
    inventory: useDashboardQuery("inventory", "inventory", filters, inventoryItemSchema.array()),
  };
}
