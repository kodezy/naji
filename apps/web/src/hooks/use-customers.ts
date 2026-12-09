import { customerSummarySchema } from "@naji/schemas";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";
import { searchParams } from "@/shared/api/search-params";

type CustomerPeriod = { q?: string; from?: string; to?: string };

export function useCustomerSummaries({ q, from, to }: CustomerPeriod) {
  const params = searchParams({ q, from, to });

  return useQuery({
    queryKey: ["customers", "summaries", params.toString()],
    queryFn: async () => customerSummarySchema.array().parse(await apiFetch<unknown>(`/api/customers?${params}`)),
    placeholderData: keepPreviousData,
  });
}
