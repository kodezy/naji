import type { Readable } from "node:stream";

import type { EmailLocale } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { APP_CONFIG, type AppConfig } from "../../shared/config/config.js";
import { isMissingObject, StorageService } from "../../shared/storage/storage.service.js";
import { createArchive } from "./archive/archive.js";
import { LABELS } from "./archive/labels.js";
import type { ExportedAttachment } from "./archive/snapshot.js";
import { buildWorkbook } from "./archive/workbook.js";
import { ExportRepository } from "./export.repository.js";

@Injectable()
export class ExportService {
  private readonly running = new Set<string>();

  constructor(
    @Inject(ExportRepository) private readonly exports: ExportRepository,
    @Inject(StorageService) private readonly storage: StorageService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  reserve(userId: string): (() => void) | null {
    if (this.running.has(userId)) {
      return null;
    }

    this.running.add(userId);

    return () => this.running.delete(userId);
  }

  async build(userId: string, locale: EmailLocale): Promise<Readable> {
    const labels = LABELS[locale];
    const contents = await this.exports.readSnapshot(userId, async (snapshot) => ({
      attachments: await snapshot.attachments(),
      workbook: await buildWorkbook(snapshot, labels),
    }));

    return createArchive({ ...contents, open: (attachment) => this.open(attachment) }, labels);
  }

  private async open({ storageKey }: ExportedAttachment): Promise<Readable | null> {
    try {
      return await this.storage.getStream(this.config.s3.bucket, storageKey);
    } catch (error) {
      if (isMissingObject(error)) {
        return null;
      }

      throw error;
    }
  }
}
