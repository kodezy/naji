import { useMutation } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";
import { useInvalidateLedger } from "@/shared/api/use-invalidate-ledger";

export function useBulkDeleteTransactions() {
  const invalidate = useInvalidateLedger();

  return useMutation({
    mutationFn: (ids: string[]) =>
      apiFetch<undefined>("/api/transactions/bulk-delete", { method: "POST", body: JSON.stringify({ ids }) }),
    onSuccess: invalidate,
  });
}
