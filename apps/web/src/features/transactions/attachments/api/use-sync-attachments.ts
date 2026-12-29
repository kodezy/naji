import type { TransactionMediaDto } from "@naji/schemas";
import { useMutation } from "@tanstack/react-query";

import { type StagedUpload, syncTransactionMedia } from "@/features/transactions/attachments/api/transaction-media";
import { useInvalidateLedger } from "@/shared/api/use-invalidate-ledger";

type SyncVariables = { id: string; media: TransactionMediaDto[]; add: StagedUpload[]; remove: string[] };

export function useSyncAttachments() {
  const invalidate = useInvalidateLedger();

  return useMutation({
    mutationFn: ({ id, media, add, remove }: SyncVariables) =>
      syncTransactionMedia({ transactionId: id, media, add, remove }),
    onSuccess: invalidate,
  });
}
