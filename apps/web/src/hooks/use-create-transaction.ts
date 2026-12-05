import { type CreateTransactionInput, transactionSchema } from "@naji/schemas";
import { useMutation } from "@tanstack/react-query";

import { useInvalidateLedger } from "@/hooks/use-transactions";
import { apiFetch } from "@/shared/api/client";

type CreateVariables = { input: CreateTransactionInput; key: string };

export function useCreateTransaction() {
  const invalidate = useInvalidateLedger();

  return useMutation({
    mutationFn: async ({ input, key }: CreateVariables) =>
      transactionSchema.parse(
        await apiFetch<unknown>("/api/transactions", {
          method: "POST",
          headers: { "Idempotency-Key": key },
          body: JSON.stringify(input),
        }),
      ),
    onSuccess: invalidate,
  });
}
