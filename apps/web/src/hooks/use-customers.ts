import {
  customerDeletionImpactSchema,
  customerSummarySchema,
  customersOverviewSchema,
  type DeleteCustomerWithTransactionsInput,
} from "@naji/schemas";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useInvalidateLedger } from "@/hooks/use-transactions";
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

export function useCustomersOverview({ q, from, to }: CustomerPeriod) {
  const params = searchParams({ q, from, to });

  return useQuery({
    queryKey: ["customers", "overview", params.toString()],
    queryFn: async () => customersOverviewSchema.parse(await apiFetch<unknown>(`/api/customers/overview?${params}`)),
    placeholderData: keepPreviousData,
  });
}

export function useCustomerDeletionImpact(ids: string[], open: boolean) {
  return useQuery({
    queryKey: ["customer-deletion-impact", ids],
    queryFn: async ({ signal }) =>
      customerDeletionImpactSchema.parse(
        await apiFetch<unknown>("/api/customers/deletion-impact", {
          method: "POST",
          body: JSON.stringify({ ids }),
          signal,
        }),
      ),
    enabled: open && ids.length > 0,
  });
}

export function useDeleteCustomer() {
  const invalidate = useInvalidateCustomerDeletion();

  return useMutation({
    mutationFn: ({ id, confirmation }: { id: string; confirmation?: DeleteCustomerWithTransactionsInput }) =>
      confirmation
        ? apiFetch<undefined>(`/api/customers/${id}/delete-with-transactions`, {
            method: "POST",
            body: JSON.stringify(confirmation),
          })
        : apiFetch<undefined>(`/api/customers/${id}`, { method: "DELETE" }),
    onSettled: invalidate,
  });
}

export function useBulkDeleteCustomers() {
  const invalidate = useInvalidateCustomerDeletion();

  return useMutation({
    mutationFn: (ids: string[]) =>
      apiFetch<undefined>("/api/customers/bulk-delete", { method: "POST", body: JSON.stringify({ ids }) }),
    onSuccess: invalidate,
  });
}

function useInvalidateCustomerDeletion() {
  const invalidateLedger = useInvalidateLedger();
  const queryClient = useQueryClient();

  return () => Promise.all([invalidateLedger(), queryClient.invalidateQueries({ queryKey: ["communities"] })]);
}
