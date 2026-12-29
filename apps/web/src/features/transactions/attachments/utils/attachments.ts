import {
  ATTACHMENT_EXTENSIONS,
  ATTACHMENT_IMAGE_TYPES,
  MAX_ATTACHMENT_BYTES,
  MAX_TRANSACTION_ATTACHMENTS,
  type TransactionMediaDto,
} from "@naji/schemas";

import type { UploadFailure } from "@/features/transactions/attachments/api/transaction-media";
import { MEGABYTE } from "@/shared/format/file-size";
import { randomUuid } from "@/shared/id/random-uuid";

export const ATTACHMENT_ACCEPT = ATTACHMENT_EXTENSIONS.map((extension) => `.${extension}`).join(",");
export const ATTACHMENT_MAX_MB = MAX_ATTACHMENT_BYTES / MEGABYTE;

const IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp"]);

export type Rejection = { name: string; reason: "type" | "size" | "empty" | "cap" };

export type FormAttachment = {
  key: string;
  name: string;
  size: number | null;
  isImage: boolean;
  previewUrl?: string;
  failure?: UploadFailure;
  file?: File;
  operationId?: string;
  id?: string;
  url?: string;
};

export function stageFiles(
  current: FormAttachment[],
  files: File[],
): { attachments: FormAttachment[]; rejected: Rejection[] } {
  const attachments = [...current];
  const rejected: Rejection[] = [];

  for (const file of files) {
    const reason = rejection(file, attachments.length);

    if (reason) {
      rejected.push({ name: file.name, reason });
      continue;
    }

    attachments.push(stagedAttachment(file, randomUuid()));
  }

  return { attachments, rejected };
}

export function attachmentsFromMedia(media: TransactionMediaDto[]): FormAttachment[] {
  return media.map((item) => {
    const isImage = (ATTACHMENT_IMAGE_TYPES as readonly string[]).includes(item.mediaType);

    return {
      key: item.id,
      name: item.filename,
      size: item.byteSize,
      isImage,
      previewUrl: isImage ? item.url : undefined,
      id: item.id,
      url: item.url,
    };
  });
}

export function attachmentsAreDirty(attachments: FormAttachment[], baselineIds: string[]): boolean {
  const savedIds = attachments.flatMap((attachment) => (attachment.id && !attachment.file ? [attachment.id] : []));

  if (attachments.some((attachment) => attachment.file) || savedIds.length !== baselineIds.length) {
    return true;
  }

  return savedIds.some((id, index) => id !== baselineIds[index]);
}

export function stagedAttachment(file: File, operationId: string): FormAttachment {
  const isImage = IMAGE_EXTENSIONS.has(extensionOf(file.name));

  return {
    key: randomUuid(),
    name: file.name,
    size: file.size,
    isImage,
    previewUrl: isImage ? URL.createObjectURL(file) : undefined,
    file,
    operationId,
  };
}

export function revokePreviews(attachments: FormAttachment[]) {
  for (const attachment of attachments) {
    if (attachment.file && attachment.previewUrl) {
      URL.revokeObjectURL(attachment.previewUrl);
    }
  }
}

function rejection(file: File, count: number): Rejection["reason"] | undefined {
  if (count >= MAX_TRANSACTION_ATTACHMENTS) {
    return "cap";
  }

  if (!(ATTACHMENT_EXTENSIONS as readonly string[]).includes(extensionOf(file.name))) {
    return "type";
  }

  if (file.size < 1) {
    return "empty";
  }

  return file.size > MAX_ATTACHMENT_BYTES ? "size" : undefined;
}

function extensionOf(name: string): string {
  return name.slice(name.lastIndexOf(".") + 1).toLowerCase();
}
