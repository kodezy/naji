import { randomUUID } from "node:crypto";

import { type AttachmentUsage, MAX_TRANSACTION_ATTACHMENTS, type TransactionMediaDto } from "@naji/schemas";
import { Inject, Injectable, Logger } from "@nestjs/common";

import { APP_CONFIG, type AppConfig } from "../../../shared/config/config.js";
import { AppError, fieldError, invalidMedia, notFound } from "../../../shared/http/app-error.js";
import { contentDisposition } from "../../../shared/http/content-disposition.js";
import { orNotFound } from "../../../shared/http/or-not-found.js";
import { isMissingObject, StorageService } from "../../../shared/storage/storage.service.js";
import { toMediaDto } from "../transaction.mapper.js";
import type { Tx } from "../transactions.repository.js";
import { type Attachment, type Upload, validateAttachment } from "./attachment.js";
import { TransactionMediaRepository } from "./transaction-media.repository.js";

const OPERATION_ID = /^[A-Za-z0-9-]{8,64}$/;
const DISCARD_BATCH_SIZE = 50;

const SLOTS = Array.from({ length: MAX_TRANSACTION_ATTACHMENTS }, (_, slot) => slot);

type MediaFile = { bytes: Uint8Array; mediaType: string; disposition: string };

@Injectable()
export class TransactionMediaService {
  private readonly logger = new Logger(TransactionMediaService.name);

  constructor(
    @Inject(TransactionMediaRepository) private readonly media: TransactionMediaRepository,
    @Inject(StorageService) private readonly storage: StorageService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async addMedia(
    userId: string,
    transactionId: string,
    file: Upload | undefined,
    operationId: string | undefined,
  ): Promise<TransactionMediaDto> {
    if (!file) {
      throw invalidMedia("empty");
    }

    if (operationId !== undefined && !OPERATION_ID.test(operationId)) {
      throw fieldError("operationId", "The upload operation id is not valid");
    }

    if (!(await this.media.transactionExists(userId, transactionId))) {
      throw notFound();
    }

    const attachment = await validateAttachment(file);
    const stored = operationId && (await this.media.findByOperation(userId, transactionId, operationId));

    if (stored) {
      return toMediaDto(transactionId, stored);
    }

    this.requireStorage(await this.media.usedBytes(userId), attachment);

    const id = randomUUID();
    const storageKey = `${userId}/${transactionId}/${id}.${attachment.extension}`;

    await this.storage.put(this.bucket, storageKey, attachment.bytes, attachment.mediaType);

    try {
      const saved = await this.media.transact((tx) =>
        this.save(tx, { userId, transactionId, id, storageKey, attachment, operationId: operationId ?? null }),
      );

      if (saved.id !== id) {
        await this.discard([storageKey]);
      }

      return toMediaDto(transactionId, saved);
    } catch (error) {
      await this.discard([storageKey]);

      throw error;
    }
  }

  async usage(userId: string): Promise<AttachmentUsage> {
    return { usedBytes: await this.media.usedBytes(userId), limitBytes: this.storageLimitBytes };
  }

  async getMedia(userId: string, transactionId: string, mediaId: string, download: boolean): Promise<MediaFile> {
    const row = orNotFound(await this.media.find(userId, transactionId, mediaId));

    const { mediaType } = row;
    const isImage = mediaType.startsWith("image/");

    try {
      const bytes = await this.storage.get(this.bucket, row.storageKey);

      return {
        bytes,
        mediaType,
        disposition: contentDisposition(isImage && !download ? "inline" : "attachment", row.filename),
      };
    } catch (error) {
      throw isMissingObject(error) ? notFound() : error;
    }
  }

  async removeMedia(userId: string, transactionId: string, mediaId: string): Promise<void> {
    const row = orNotFound(await this.media.find(userId, transactionId, mediaId));

    await this.storage.delete(this.bucket, row.storageKey);
    await this.media.remove(userId, row.id);
  }

  async discard(storageKeys: string[]): Promise<void> {
    for (let start = 0; start < storageKeys.length; start += DISCARD_BATCH_SIZE) {
      const batch = storageKeys.slice(start, start + DISCARD_BATCH_SIZE);

      await Promise.all(
        batch.map((key) =>
          this.storage
            .delete(this.bucket, key)
            .catch((error: unknown) =>
              this.logger.error(`Could not delete the stored object ${key}: ${String(error)}`),
            ),
        ),
      );
    }
  }

  private async save(
    tx: Tx,
    input: {
      userId: string;
      transactionId: string;
      id: string;
      storageKey: string;
      attachment: Attachment;
      operationId: string | null;
    },
  ) {
    const { userId, transactionId, id, storageKey, attachment, operationId } = input;

    if (!(await this.media.lockTransaction(tx, userId, transactionId))) {
      throw notFound();
    }

    if (operationId) {
      const replay = await this.media.findByOperation(userId, transactionId, operationId, tx);

      if (replay) {
        return replay;
      }
    }

    const used = new Set(await this.media.takenPositions(tx, userId, transactionId));
    const position = SLOTS.find((slot) => !used.has(slot));

    if (position === undefined) {
      throw mediaLimit();
    }

    await this.media.lockStorage(tx, userId);
    this.requireStorage(await this.media.usedBytes(userId, tx), attachment);

    return this.media.create(tx, {
      id,
      userId,
      transactionId,
      position,
      storageKey,
      filename: attachment.filename,
      mediaType: attachment.mediaType,
      byteSize: attachment.bytes.length,
      uploadOperationId: operationId,
    });
  }

  private requireStorage(usedBytes: number, attachment: Attachment): void {
    if (usedBytes + attachment.bytes.length > this.storageLimitBytes) {
      throw storageLimit(this.storageLimitBytes);
    }
  }

  private get bucket(): string {
    return this.config.s3.bucket;
  }

  private get storageLimitBytes(): number {
    return this.config.attachments.storageLimitBytes;
  }
}

function storageLimit(limitBytes: number): AppError {
  return new AppError(422, "STORAGE_LIMIT", "The file does not fit in the attachment storage of this account", {
    limitBytes,
  });
}

function mediaLimit(): AppError {
  return new AppError(422, "MEDIA_LIMIT", `A transaction can have at most ${MAX_TRANSACTION_ATTACHMENTS} attachments`);
}
