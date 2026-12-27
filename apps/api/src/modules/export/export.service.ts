import { randomUUID } from "node:crypto";

import { type CreateExportInput, createExportSchema, type EmailLocale, type ExportDto } from "@naji/schemas";
import { Inject, Injectable, Logger } from "@nestjs/common";

import { APP_CONFIG, type AppConfig } from "../../shared/config/config.js";
import { toIsoDate } from "../../shared/date/iso-date.js";
import { notFound } from "../../shared/http/app-error.js";
import { isMissingObject, StorageService, type StoredStream } from "../../shared/storage/storage.service.js";
import { RealtimeService } from "../realtime/realtime.service.js";
import { ExportBuilder } from "./export.builder.js";
import { toExportDto } from "./export.mapper.js";
import { ExportRepository, type ExportRow } from "./export.repository.js";

const LIFETIME_MS = 7 * 24 * 60 * 60_000;
const ARCHIVE_TYPE = "application/zip";

type ExportFile = StoredStream & { filename: string };

@Injectable()
export class ExportService {
  private readonly logger = new Logger(ExportService.name);

  constructor(
    @Inject(ExportRepository) private readonly exports: ExportRepository,
    @Inject(ExportBuilder) private readonly builder: ExportBuilder,
    @Inject(StorageService) private readonly storage: StorageService,
    @Inject(RealtimeService) private readonly realtime: RealtimeService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async current(userId: string): Promise<ExportDto | null> {
    const row = await this.available(userId);

    return row && toExportDto(row);
  }

  async request(userId: string, { locale }: CreateExportInput): Promise<ExportDto> {
    const { replacedId } = await this.exports.start({ id: randomUUID(), userId, locale, requestedAt: new Date() });

    if (replacedId) {
      await this.discard(userId, replacedId);
    }

    const row = await this.exports.find(userId);

    if (!row) {
      throw new Error("The export was removed while it was being requested");
    }

    return toExportDto(row);
  }

  async file(userId: string): Promise<ExportFile> {
    const row = await this.available(userId);

    if (row?.status !== "READY") {
      throw notFound();
    }

    try {
      const stored = await this.storage.getStream(this.config.s3.bucket, objectKey(userId, row.id));

      return { ...stored, filename: `naji-${toIsoDate(row.requestedAt)}.zip` };
    } catch (error) {
      throw isMissingObject(error) ? notFound() : error;
    }
  }

  async run(id: string): Promise<void> {
    const row = await this.exports.findPending(id);

    if (!row) {
      return;
    }

    const { userId } = row;
    const { stream, missing } = await this.builder.build(userId, localeOf(row));
    const byteSize = await this.storage.putStream(this.config.s3.bucket, objectKey(userId, id), stream, ARCHIVE_TYPE);
    const expiresAt = new Date(Date.now() + LIFETIME_MS);

    if (await this.exports.finish(id, { expiresAt, byteSize, missingAttachments: missing.length })) {
      this.logger.log(`Export ${id} is ready`);
      this.realtime.notify(userId);
    } else if (!(await this.exports.exists(id))) {
      await this.discard(userId, id);
    }
  }

  async fail(id: string): Promise<void> {
    const failed = await this.exports.fail(id);

    if (failed) {
      this.realtime.notify(failed.userId);
    }
  }

  async expire(): Promise<void> {
    const now = new Date();

    for (const { id, userId } of await this.exports.findExpired(now)) {
      if (await this.exports.removeExpired(id, now)) {
        await this.discard(userId, id);
      }
    }
  }

  pendingIds(): Promise<string[]> {
    return this.exports.pendingIds();
  }

  private async available(userId: string): Promise<ExportRow | null> {
    const row = await this.exports.find(userId);

    return row?.expiresAt && row.expiresAt <= new Date() ? null : row;
  }

  private async discard(userId: string, id: string): Promise<void> {
    try {
      await this.storage.delete(this.config.s3.bucket, objectKey(userId, id));
    } catch (error) {
      this.logger.error(`Could not delete the file of export ${id}: ${String(error)}`);
    }
  }
}

function objectKey(userId: string, exportId: string): string {
  return `exports/${userId}/${exportId}.zip`;
}

function localeOf({ locale }: ExportRow): EmailLocale {
  return createExportSchema.parse({ locale }).locale;
}
