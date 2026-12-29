import { type CreateTransactionInput, transactionSchema } from "@naji/schemas";
import { useMutation } from "@tanstack/react-query";

import { type StagedUpload, syncTransactionMedia } from "@/features/transactions/attachments/api/transaction-media";
import { apiFetch } from "@/shared/api/client";
import { useInvalidateLedger } from "@/shared/api/use-invalidate-ledger";

type CreateVariables = { input: CreateTransactionInput; key: string; add?: StagedUpload[] };

export function useCreateTransaction() {
  const invalidate = useInvalidateLedger();

  return useMutation({
    mutationFn: async ({ input, key, add = [] }: CreateVariables) => {
      const transaction = transactionSchema.parse(
        await apiFetch<unknown>("/api/transactions", {
          method: "POST",
          headers: { "Idempotency-Key": key },
          body: JSON.stringify(input),
        }),
      );
      const synced = await syncTransactionMedia({
        transactionId: transaction.id,
        media: transaction.media,
        add,
        remove: [],
      });

      return {
        transaction: { ...transaction, media: synced.media },
        failedUploads: synced.failedUploads,
        failedDeletes: synced.failedDeletes,
      };
    },
    onSuccess: invalidate,
  });
}
