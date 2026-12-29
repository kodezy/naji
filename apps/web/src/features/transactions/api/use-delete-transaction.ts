import { useMutation } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";
import { useInvalidateLedger } from "@/shared/api/use-invalidate-ledger";

export function useDeleteTransaction() {
  const invalidate = useInvalidateLedger();

  return useMutation({
    mutationFn: (id: string) => apiFetch<undefined>(`/api/transactions/${id}`, { method: "DELETE" }),
    onSuccess: invalidate,
  });
}
