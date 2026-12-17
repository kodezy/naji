import {
  ATTACHMENT_EXTENSIONS,
  ATTACHMENT_IMAGE_TYPES,
  MAX_ATTACHMENT_BYTES,
  MAX_TRANSACTION_ATTACHMENTS,
  type TransactionMediaDto,
} from "@naji/schemas";

import { randomUuid } from "@/shared/id/random-uuid";

export const ATTACHMENT_ACCEPT = ATTACHMENT_EXTENSIONS.map((extension) => `.${extension}`).join(",");
export const ATTACHMENT_LIMIT = MAX_TRANSACTION_ATTACHMENTS;
export const ATTACHMENT_MAX_MB = MAX_ATTACHMENT_BYTES / (1024 * 1024);

const IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp"]);

export type Rejection = { name: string; reason: "type" | "size" | "empty" | "cap" };

export type FormAttachment = {
  key: string;
  name: string | null;
  size: number | null;
  isImage: boolean;
  previewUrl?: string;
  failed: boolean;
  file?: File;
  operationId?: string;
  id?: string;
  url?: string;
};

export function extensionOf(name: string): string {
  return name.slice(name.lastIndexOf(".") + 1).toLowerCase();
}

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
  return media.map((item) => ({
    key: item.id,
    name: item.filename,
    size: item.byteSize,
    isImage: item.mediaType === null || (ATTACHMENT_IMAGE_TYPES as readonly string[]).includes(item.mediaType),
    previewUrl: item.mediaType === null || item.mediaType.startsWith("image/") ? item.url : undefined,
    failed: false,
    id: item.id,
    url: item.url,
  }));
}

export function attachmentsAreDirty(attachments: FormAttachment[], baselineIds: string[]): boolean {
  const savedIds = attachments.flatMap((attachment) => (attachment.id && !attachment.file ? [attachment.id] : []));

  if (attachments.some((attachment) => attachment.file) || savedIds.length !== baselineIds.length) {
    return true;
  }

  return savedIds.some((id, index) => id !== baselineIds[index]);
}

export function revokePreviews(attachments: FormAttachment[]) {
  for (const attachment of attachments) {
    if (attachment.file && attachment.previewUrl) {
      URL.revokeObjectURL(attachment.previewUrl);
    }
  }
}

function rejection(file: File, count: number): Rejection["reason"] | undefined {
  if (count >= ATTACHMENT_LIMIT) {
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

export function stagedAttachment(file: File, operationId: string): FormAttachment {
  const isImage = IMAGE_EXTENSIONS.has(extensionOf(file.name));

  return {
    key: randomUuid(),
    name: file.name,
    size: file.size,
    isImage,
    previewUrl: isImage ? URL.createObjectURL(file) : undefined,
    failed: false,
    file,
    operationId,
  };
}
