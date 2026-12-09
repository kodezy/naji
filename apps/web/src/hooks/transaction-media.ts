import { type TransactionMediaDto, transactionMediaSchema } from "@naji/schemas";

import { apiFetch } from "@/shared/api/client";

const MAX_TRANSACTION_PHOTOS = 3;

export type MediaSyncResult = {
  media: TransactionMediaDto[];
  failedUploads: File[];
  failedDeletes: string[];
};

export async function syncTransactionMedia(options: {
  transactionId: string;
  media: TransactionMediaDto[];
  add: File[];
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

  const failedUploads: File[] = [];

  for (const file of options.add) {
    if (media.length >= MAX_TRANSACTION_PHOTOS) {
      break;
    }

    try {
      const uploaded = transactionMediaSchema.parse(
        await apiFetch<unknown>(`/api/transactions/${options.transactionId}/media`, {
          method: "POST",
          body: fileBody(file),
        }),
      );

      if (existingIds.has(uploaded.id)) {
        continue;
      }

      media = [...media, uploaded];
      existingIds.add(uploaded.id);
    } catch {
      failedUploads.push(file);
    }
  }

  return { media, failedUploads, failedDeletes };
}

function fileBody(file: File): FormData {
  const body = new FormData();
  body.append("file", file);

  return body;
}
