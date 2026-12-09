import { useMutation } from "@tanstack/react-query";

import { useInvalidateLedger } from "@/hooks/use-transactions";
import { apiFetch } from "@/shared/api/client";

function useBulkDelete(resource: "transactions" | "customers") {
  const invalidate = useInvalidateLedger();

  return useMutation({
    mutationFn: (ids: string[]) =>
      apiFetch<undefined>(`/api/${resource}/bulk-delete`, { method: "POST", body: JSON.stringify({ ids }) }),
    onSuccess: invalidate,
  });
}

export function useBulkDeleteTransactions() {
  return useBulkDelete("transactions");
}

export function useBulkDeleteCustomers() {
  return useBulkDelete("customers");
}
