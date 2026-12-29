import { servicesOverviewSchema } from "@naji/schemas";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";
import { searchParams } from "@/shared/api/search-params";
import { PERFORMANCE_FILTER_KEYS, type PerformanceSearch } from "@/shared/filters/search";

const SERVICES_OVERVIEW_KEYS = [...PERFORMANCE_FILTER_KEYS, "q", "from", "to"] as const;

export function useServicesOverview(search: PerformanceSearch) {
  const params = searchParams(Object.fromEntries(SERVICES_OVERVIEW_KEYS.map((key) => [key, search[key]])));

  return useQuery({
    queryKey: ["performance", "services-overview", params.toString()],
    queryFn: async () =>
      servicesOverviewSchema.parse(await apiFetch<unknown>(`/api/performance/services-overview?${params}`)),
    placeholderData: keepPreviousData,
  });
}
