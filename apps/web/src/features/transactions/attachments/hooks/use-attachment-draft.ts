import type { TransactionMediaDto } from "@naji/schemas";
import { useEffect, useRef, useState } from "react";

import type { AttachmentChanges, FailedUpload } from "@/features/transactions/attachments/api/transaction-media";
import {
  attachmentsAreDirty,
  attachmentsFromMedia,
  type FormAttachment,
  type Rejection,
  revokePreviews,
  stagedAttachment,
} from "@/features/transactions/attachments/utils/attachments";

type FailedSave = { media: TransactionMediaDto[]; failedUploads: FailedUpload[] };

export function useAttachmentDraft(saved: TransactionMediaDto[]) {
  const [attachments, setAttachments] = useState<FormAttachment[]>(() => attachmentsFromMedia(saved));
  const [rejections, setRejections] = useState<Rejection[]>([]);
  const latest = useRef(attachments);
  const savedIds = saved.map(({ id }) => id);

  useEffect(() => {
    latest.current = attachments;
  }, [attachments]);

  useEffect(() => () => revokePreviews(latest.current), []);

  function changes(): AttachmentChanges {
    const add = attachments.flatMap(({ file, operationId }) => (file && operationId ? [{ file, operationId }] : []));
    const keptIds = new Set(attachments.flatMap(({ id, file }) => (id && !file ? [id] : [])));

    return { add, remove: savedIds.filter((id) => !keptIds.has(id)) };
  }

  function keepFailed({ media, failedUploads }: FailedSave) {
    const staged = new Map(attachments.flatMap((item) => (item.file ? [[item.file, item] as const] : [])));

    setAttachments([
      ...attachmentsFromMedia(media),
      ...failedUploads.map(({ file, operationId, failure }) => ({
        ...(staged.get(file) ?? stagedAttachment(file, operationId)),
        failure,
      })),
    ]);
  }

  return {
    attachments,
    rejections,
    isDirty: attachmentsAreDirty(attachments, savedIds),
    setAttachments,
    setRejections,
    changes,
    keepFailed,
  };
}
