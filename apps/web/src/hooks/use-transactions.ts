import {
  assetTransactionPageSchema,
  DEFAULT_PAGE_SIZE,
  suggestionSchema,
  transactionLocationSchema,
} from "@naji/schemas";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiRequestError, apiFetch } from "@/shared/api/client";
import { searchParams } from "@/shared/api/search-params";
import { FILTER_KEYS, type FilterSearch } from "@/shared/filters/search";

const QUERY_KEYS = [...FILTER_KEYS, "from", "to", "q"] as const;
const LEDGER_KEYS = ["transactions", "performance", "customers", "assets", "inventory"] as const;

export function useTransactions(search: FilterSearch, enabled = true) {
  const params = transactionParams(search);

  return useQuery({
    queryKey: ["transactions", params.toString()],
    queryFn: async () => assetTransactionPageSchema.parse(await apiFetch<unknown>(`/api/transactions?${params}`)),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useTransactionLocation(search: FilterSearch, id: string | undefined) {
  const params = transactionParams(search);

  params.delete("page");

  return useQuery({
    queryKey: ["transactions", "location", id, params.toString()],
    queryFn: async ({ signal }) => {
      try {
        return transactionLocationSchema.parse(
          await apiFetch<unknown>(`/api/transactions/${encodeURIComponent(id ?? "")}/location?${params}`, { signal }),
        );
      } catch (error) {
        if (error instanceof ApiRequestError && error.status === 404) {
          return null;
        }

        throw error;
      }
    },
    enabled: id !== undefined,
    retry: false,
  });
}

export function useSuggestion(enabled: boolean) {
  return useQuery({
    queryKey: ["transactions", "suggestion"],
    queryFn: async () => suggestionSchema.parse(await apiFetch<unknown>("/api/transactions/suggestion")),
    enabled,
  });
}

export function useInvalidateLedger() {
  const queryClient = useQueryClient();

  return () => Promise.all(LEDGER_KEYS.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
}

function transactionParams(search: FilterSearch): URLSearchParams {
  const params = searchParams(Object.fromEntries(QUERY_KEYS.map((key) => [key, search[key]])));

  params.set("recordKind", "ASSET");
  params.set("page", String(search.page ?? 1));
  params.set("pageSize", String(search.pageSize ?? DEFAULT_PAGE_SIZE));

  if (search.sort) {
    params.set("sort", search.sort);
    params.set("order", search.order ?? "desc");
  }

  return params;
}
