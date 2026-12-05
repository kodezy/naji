import { suggestionSchema, transactionPageSchema } from "@naji/schemas";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";
import { DEFAULT_PAGE_SIZE, FILTER_KEYS, type FilterSearch } from "@/shared/filters/search";

const QUERY_KEYS = [...FILTER_KEYS, "from", "to", "q"] as const;

export function transactionParams(search: FilterSearch): URLSearchParams {
  const params = new URLSearchParams();

  for (const key of QUERY_KEYS) {
    const value = search[key];

    if (value !== undefined) {
      params.set(key, value);
    }
  }

  params.set("page", String(search.page ?? 1));
  params.set("pageSize", String(search.pageSize ?? DEFAULT_PAGE_SIZE));

  return params;
}

export function useTransactions(search: FilterSearch, enabled = true) {
  const params = transactionParams(search);

  return useQuery({
    queryKey: ["transactions", params.toString()],
    queryFn: async () => transactionPageSchema.parse(await apiFetch<unknown>(`/api/transactions?${params}`)),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useSuggestion(enabled: boolean) {
  return useQuery({
    queryKey: ["transactions", "suggestion"],
    queryFn: async () => suggestionSchema.parse(await apiFetch<unknown>("/api/transactions/suggestion")),
    enabled,
  });
}

const LEDGER_KEYS = ["transactions", "dashboard", "stocks", "customers", "assets"] as const;

export function useInvalidateLedger() {
  const queryClient = useQueryClient();

  return () => Promise.all(LEDGER_KEYS.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
}
