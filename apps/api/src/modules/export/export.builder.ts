import type { Readable } from "node:stream";

import type { EmailLocale } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { APP_CONFIG, type AppConfig } from "../../shared/config/config.js";
import { isMissingObject, StorageService } from "../../shared/storage/storage.service.js";
import { type Archive, createArchive } from "./archive/archive.js";
import { LABELS } from "./archive/labels.js";
import type { ExportedAttachment } from "./archive/snapshot.js";
import { buildWorkbook } from "./archive/workbook.js";
import { ExportRepository } from "./export.repository.js";

@Injectable()
export class ExportBuilder {
  constructor(
    @Inject(ExportRepository) private readonly exports: ExportRepository,
    @Inject(StorageService) private readonly storage: StorageService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async build(userId: string, locale: EmailLocale): Promise<Archive> {
    const labels = LABELS[locale];
    const contents = await this.exports.readSnapshot(userId, async (snapshot) => ({
      attachments: await snapshot.attachments(),
      workbook: await buildWorkbook(snapshot, labels),
    }));

    return createArchive({ ...contents, open: (attachment) => this.open(attachment) }, labels);
  }

  private async open({ storageKey }: ExportedAttachment): Promise<Readable | null> {
    try {
      const { body } = await this.storage.getStream(this.config.s3.bucket, storageKey);

      return body;
    } catch (error) {
      if (isMissingObject(error)) {
        return null;
      }

      throw error;
    }
  }
}
