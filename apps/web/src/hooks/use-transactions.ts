import {
  DEFAULT_PAGE_SIZE,
  type RecordKind,
  suggestionSchema,
  transactionLocationSchema,
  transactionPageSchema,
} from "@naji/schemas";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiRequestError, apiFetch } from "@/shared/api/client";
import { searchParams } from "@/shared/api/search-params";
import { FILTER_KEYS, type FilterSearch } from "@/shared/filters/search";

const QUERY_KEYS = [...FILTER_KEYS, "recordKind", "serviceTypeId", "status", "from", "to", "q"] as const;
const LEDGER_KEYS = [
  "transactions",
  "performance",
  "customers",
  "communities",
  "servers",
  "categories",
  "assets",
  "serviceTypes",
  "services",
  "inventory",
] as const;

type Scope = { recordKind?: RecordKind };

export function useTransactions(search: FilterSearch, enabled = true, scope: Scope = {}) {
  const params = transactionParams(search, scope);

  return useQuery({
    queryKey: ["transactions", params.toString()],
    queryFn: async () => transactionPageSchema.parse(await apiFetch<unknown>(`/api/transactions?${params}`)),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useTransactionLocation(search: FilterSearch, id: string | undefined, scope: Scope = {}) {
  const params = transactionParams(search, scope);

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

function transactionParams(search: FilterSearch, scope: Scope): URLSearchParams {
  const params = searchParams(Object.fromEntries(QUERY_KEYS.map((key) => [key, search[key]])));

  if (scope.recordKind) {
    params.set("recordKind", scope.recordKind);
  }

  params.set("page", String(search.page ?? 1));
  params.set("pageSize", String(search.pageSize ?? DEFAULT_PAGE_SIZE));

  if (search.sort) {
    params.set("sort", search.sort);
    params.set("order", search.order ?? "desc");
  }

  return params;
}
