import { useMutation } from "@tanstack/react-query";

import { useInvalidateLedger } from "@/hooks/use-invalidate-ledger";
import { apiFetch } from "@/shared/api/client";

export function useDeleteTransaction() {
  const invalidate = useInvalidateLedger();

  return useMutation({
    mutationFn: (id: string) => apiFetch<undefined>(`/api/transactions/${id}`, { method: "DELETE" }),
    onSuccess: invalidate,
  });
}
