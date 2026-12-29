import type {
  CreateTransactionInput,
  TransactionDto,
  TransactionMediaDto,
  UpdateTransactionInput,
} from "@naji/schemas";
import { useState } from "react";

import { useCreateTransaction } from "@/features/transactions/api/use-create-transaction";
import { useUpdateTransaction } from "@/features/transactions/api/use-update-transaction";
import type { StagedUpload } from "@/features/transactions/attachments/api/transaction-media";
import { useSyncAttachments } from "@/features/transactions/attachments/api/use-sync-attachments";
import { randomUuid } from "@/shared/id/random-uuid";

export type AttachmentChanges = { add: StagedUpload[]; remove: string[] };

type SavedRecord = { id: string; media: TransactionMediaDto[] };

type SaveResult = {
  transaction?: TransactionDto;
  media: TransactionMediaDto[];
  failedUploads: StagedUpload[];
  failedDeletes: string[];
};

export function useSaveTransaction(transaction: TransactionDto | undefined) {
  const creation = useCreateTransaction();
  const edition = useUpdateTransaction();
  const attachmentSync = useSyncAttachments();
  const [idempotencyKey] = useState(randomUuid);
  const [partlySaved, setPartlySaved] = useState<SavedRecord>();
  const record: SavedRecord | undefined = partlySaved ?? transaction;

  async function create(input: CreateTransactionInput, { add }: AttachmentChanges): Promise<SaveResult> {
    const result = await creation.mutateAsync({ input, key: idempotencyKey, add });

    return settle(result.transaction.id, { ...result, media: result.transaction.media });
  }

  async function update(id: string, input: UpdateTransactionInput, changes: AttachmentChanges): Promise<SaveResult> {
    const result = await edition.mutateAsync({ id, input, ...changes });

    return settle(id, { ...result, media: result.transaction.media });
  }

  async function syncAttachments({ id, media }: SavedRecord, changes: AttachmentChanges): Promise<SaveResult> {
    return settle(id, await attachmentSync.mutateAsync({ id, media, ...changes }));
  }

  function settle(id: string, result: SaveResult): SaveResult {
    if (result.failedUploads.length > 0 || result.failedDeletes.length > 0) {
      setPartlySaved({ id, media: result.media });
    }

    return result;
  }

  return {
    record,
    isPartlySaved: partlySaved !== undefined,
    isCreated: creation.isSuccess,
    create,
    update,
    syncAttachments,
  };
}
