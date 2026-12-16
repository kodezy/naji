import { randomUUID } from "node:crypto";

import { MAX_TRANSACTION_PHOTOS, type TransactionMediaDto } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { APP_CONFIG, type AppConfig } from "../../shared/config/config.js";
import { AppError, invalidMedia, notFound } from "../../shared/http/app-error.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { isUniqueViolation } from "../../shared/prisma/unique-violation.js";
import { StorageService } from "../../shared/storage/storage.service.js";
import { processTransactionPhoto } from "./process-photo.js";
import { mediaUrl } from "./transaction.mapper.js";

const PHOTO_SLOTS = Array.from({ length: MAX_TRANSACTION_PHOTOS }, (_, slot) => slot);

@Injectable()
export class TransactionMediaService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(StorageService) private readonly storage: StorageService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async addMedia(
    userId: string,
    transactionId: string,
    file: { buffer: Buffer; mimetype: string; size: number } | undefined,
  ): Promise<TransactionMediaDto> {
    if (!file) {
      throw invalidMedia();
    }

    const owned = await this.prisma.transaction.findFirst({
      where: { id: transactionId, userId },
      select: { id: true },
    });

    if (!owned) {
      throw notFound();
    }

    const taken = await this.prisma.transactionMedia.findMany({
      where: { transactionId, userId },
      select: { position: true },
    });

    if (taken.length >= MAX_TRANSACTION_PHOTOS) {
      throw mediaLimit();
    }

    const used = new Set(taken.map(({ position }) => position));
    const position = PHOTO_SLOTS.find((slot) => !used.has(slot));

    if (position === undefined) {
      throw mediaLimit();
    }

    const jpeg = await processTransactionPhoto(file);
    const id = randomUUID();
    const storageKey = `${userId}/${transactionId}/${id}.jpg`;

    await this.storage.put(this.bucket, storageKey, jpeg, "image/jpeg");

    try {
      await this.prisma.transactionMedia.create({
        data: { id, userId, transactionId, position, storageKey },
      });
    } catch (error) {
      await this.storage.delete(this.bucket, storageKey).catch(() => undefined);

      if (isUniqueViolation(error)) {
        throw mediaLimit();
      }

      throw error;
    }

    return { id, url: mediaUrl(transactionId, id) };
  }

  async getMedia(userId: string, transactionId: string, mediaId: string): Promise<Uint8Array> {
    const row = await this.prisma.transactionMedia.findFirst({
      where: { id: mediaId, transactionId, userId },
    });

    if (!row) {
      throw notFound();
    }

    try {
      return await this.storage.get(this.bucket, row.storageKey);
    } catch {
      throw notFound();
    }
  }

  async removeMedia(userId: string, transactionId: string, mediaId: string): Promise<void> {
    const row = await this.prisma.transactionMedia.findFirst({
      where: { id: mediaId, transactionId, userId },
    });

    if (!row) {
      throw notFound();
    }

    await this.storage.delete(this.bucket, row.storageKey);
    await this.prisma.transactionMedia.delete({ where: { id: row.id } });
  }

  async discard(storageKeys: string[]): Promise<void> {
    await Promise.all(storageKeys.map((key) => this.storage.delete(this.bucket, key).catch(() => undefined)));
  }

  private get bucket(): string {
    return this.config.s3.bucket;
  }
}

function mediaLimit(): AppError {
  return new AppError(422, "MEDIA_LIMIT", `A transaction can have at most ${MAX_TRANSACTION_PHOTOS} photos`);
}
