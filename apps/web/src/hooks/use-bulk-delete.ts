import { useMutation } from "@tanstack/react-query";

import { useInvalidateLedger } from "@/hooks/use-invalidate-ledger";
import { apiFetch } from "@/shared/api/client";

export function useBulkDeleteTransactions() {
  const invalidate = useInvalidateLedger();

  return useMutation({
    mutationFn: (ids: string[]) =>
      apiFetch<undefined>("/api/transactions/bulk-delete", { method: "POST", body: JSON.stringify({ ids }) }),
    onSuccess: invalidate,
  });
}
