import { type CustomerSummary, customerSummarySchema } from "@naji/schemas";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";

type CustomerPeriod = { q?: string; from?: string; to?: string };

export function useCustomerSummaries({ q, from, to }: CustomerPeriod) {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries({ q, from, to })) {
    if (value !== undefined) {
      params.set(key, value);
    }
  }

  return useQuery({
    queryKey: ["customers", "summaries", params.toString()],
    queryFn: async () => customerSummarySchema.array().parse(await apiFetch<unknown>(`/api/customers?${params}`)),
    placeholderData: keepPreviousData,
  });
}

export function useCustomerSummary(id: string | undefined) {
  return useQuery<CustomerSummary>({
    queryKey: ["customers", "summary", id],
    queryFn: async () => customerSummarySchema.parse(await apiFetch<unknown>(`/api/customers/${id}`)),
    enabled: id !== undefined,
  });
}
