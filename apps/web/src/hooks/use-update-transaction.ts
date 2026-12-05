import { transactionSchema, type UpdateTransactionInput } from "@naji/schemas";
import { useMutation } from "@tanstack/react-query";

import { useInvalidateLedger } from "@/hooks/use-transactions";
import { apiFetch } from "@/shared/api/client";

type UpdateVariables = { id: string; input: UpdateTransactionInput };

export function useUpdateTransaction() {
  const invalidate = useInvalidateLedger();

  return useMutation({
    mutationFn: async ({ id, input }: UpdateVariables) =>
      transactionSchema.parse(
        await apiFetch<unknown>(`/api/transactions/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
      ),
    onSuccess: invalidate,
  });
}
