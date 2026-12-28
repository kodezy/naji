import { pipeline } from "node:stream/promises";

import {
  type ExportOutcome,
  type ExportQuery,
  exportCookieName,
  exportQuerySchema,
  type SessionUser,
} from "@naji/schemas";
import { Controller, Get, Inject, Logger, Query, Res } from "@nestjs/common";
import type { Response } from "express";

import { APP_CONFIG, type AppConfig } from "../../shared/config/config.js";
import { toIsoDate } from "../../shared/date/iso-date.js";
import { contentDisposition } from "../../shared/http/content-disposition.js";
import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe.js";
import { CurrentUser } from "../auth/session/current-user.decorator.js";
import { ExportService } from "./export.service.js";

const OUTCOME_COOKIE_MS = 5 * 60_000;

@Controller("export")
export class ExportController {
  private readonly logger = new Logger(ExportController.name);

  constructor(
    @Inject(ExportService) private readonly exports: ExportService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Get()
  async download(
    @CurrentUser() user: SessionUser,
    @Query(new ZodValidationPipe(exportQuerySchema)) { locale, ticket }: ExportQuery,
    @Res() response: Response,
  ): Promise<void> {
    const report = (outcome: ExportOutcome) =>
      response.cookie(exportCookieName(ticket), outcome, { maxAge: OUTCOME_COOKIE_MS, sameSite: "lax" });
    const release = this.exports.reserve(user.id);

    if (!release) {
      report("busy");
      response.status(204).end();

      return;
    }

    try {
      const archive = await this.exports.build(user.id, locale);

      if (response.destroyed) {
        archive.destroy();

        return;
      }

      report("started");
      response.status(200).set({
        "Content-Type": "application/zip",
        "Content-Disposition": contentDisposition("attachment", `naji-${toIsoDate(new Date())}.zip`),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      });
      response.setTimeout(this.config.export.stallTimeoutMs, () => response.destroy());
      await pipeline(archive, response);
    } catch (error) {
      this.logger.error(`An export did not reach its end: ${String(error)}`);

      if (!response.headersSent) {
        report("failed");
        response.status(204).end();
      }
    } finally {
      release();
    }
  }
}
