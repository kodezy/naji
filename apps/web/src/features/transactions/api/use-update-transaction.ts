import { transactionSchema, type UpdateTransactionInput } from "@naji/schemas";
import { useMutation } from "@tanstack/react-query";

import { type StagedUpload, syncTransactionMedia } from "@/features/transactions/attachments/api/transaction-media";
import { apiFetch } from "@/shared/api/client";
import { useInvalidateLedger } from "@/shared/api/use-invalidate-ledger";

type UpdateVariables = { id: string; input: UpdateTransactionInput; add?: StagedUpload[]; remove?: string[] };

export function useUpdateTransaction() {
  const invalidate = useInvalidateLedger();

  return useMutation({
    mutationFn: async ({ id, input, add = [], remove = [] }: UpdateVariables) => {
      const transaction = transactionSchema.parse(
        await apiFetch<unknown>(`/api/transactions/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
      );
      const synced = await syncTransactionMedia({
        transactionId: id,
        media: transaction.media,
        add,
        remove,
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
