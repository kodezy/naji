import {
  MAX_TRANSACTION_ATTACHMENTS,
  storageLimitErrorSchema,
  type TransactionMediaDto,
  transactionMediaSchema,
} from "@naji/schemas";

import { apiFetch } from "@/shared/api/client";

export type StagedUpload = { file: File; operationId: string };

export type UploadFailure = { reason: "transfer" } | { reason: "storage"; limitBytes: number };

export type FailedUpload = StagedUpload & { failure: UploadFailure };

export type AttachmentChanges = { add: StagedUpload[]; remove: string[] };

type MediaSyncResult = {
  media: TransactionMediaDto[];
  failedUploads: FailedUpload[];
  failedDeletes: string[];
};

export async function syncTransactionMedia(options: {
  transactionId: string;
  media: TransactionMediaDto[];
  add: StagedUpload[];
  remove: string[];
}): Promise<MediaSyncResult> {
  let media = [...options.media];
  const existingIds = new Set(media.map((item) => item.id));
  const failedDeletes: string[] = [];

  for (const id of options.remove) {
    if (!existingIds.has(id)) {
      continue;
    }

    try {
      await apiFetch(`/api/transactions/${options.transactionId}/media/${id}`, { method: "DELETE" });
      media = media.filter((item) => item.id !== id);
      existingIds.delete(id);
    } catch {
      failedDeletes.push(id);
    }
  }

  const failedUploads: FailedUpload[] = [];

  for (const upload of options.add) {
    if (media.length >= MAX_TRANSACTION_ATTACHMENTS) {
      failedUploads.push({ ...upload, failure: { reason: "transfer" } });
      continue;
    }

    try {
      const uploaded = transactionMediaSchema.parse(
        await apiFetch<unknown>(`/api/transactions/${options.transactionId}/media`, {
          method: "POST",
          body: fileBody(upload),
        }),
      );

      if (existingIds.has(uploaded.id)) {
        continue;
      }

      media = [...media, uploaded];
      existingIds.add(uploaded.id);
    } catch (error) {
      failedUploads.push({ ...upload, failure: uploadFailure(error) });
    }
  }

  return { media, failedUploads, failedDeletes };
}

function uploadFailure(error: unknown): UploadFailure {
  const refusal = storageLimitErrorSchema.safeParse(error);

  return refusal.success ? { reason: "storage", ...refusal.data.details } : { reason: "transfer" };
}

function fileBody({ file, operationId }: StagedUpload): FormData {
  const body = new FormData();

  body.append("operationId", operationId);
  body.append("file", file);

  return body;
}
