import { customerDeletionImpactSchema, type DeleteCustomerWithTransactionsInput } from "@naji/schemas";
import { useMutation, useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";
import { searchParams } from "@/shared/api/search-params";
import { useInvalidateLedger } from "@/shared/api/use-invalidate-ledger";

export function useCustomerDeletionImpact(ids: string[], open: boolean) {
  return useQuery({
    queryKey: ["customer-deletion-impact", ids],
    queryFn: async ({ signal }) =>
      customerDeletionImpactSchema.parse(
        await apiFetch<unknown>(`/api/customers/deletion-impact?${searchParams({ ids: ids.join(",") })}`, { signal }),
      ),
    enabled: open && ids.length > 0,
  });
}

export function useDeleteCustomer() {
  const invalidate = useInvalidateLedger();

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
  const invalidate = useInvalidateLedger();

  return useMutation({
    mutationFn: (ids: string[]) =>
      apiFetch<undefined>("/api/customers/bulk-delete", { method: "POST", body: JSON.stringify({ ids }) }),
    onSuccess: invalidate,
  });
}
