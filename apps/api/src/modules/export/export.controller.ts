import { pipeline } from "node:stream/promises";

import { type CreateExportInput, createExportSchema, type ExportDto, type SessionUser } from "@naji/schemas";
import { Body, Controller, Get, HttpCode, Inject, Logger, Post, Res } from "@nestjs/common";
import type { Response } from "express";

import { contentDisposition } from "../../shared/http/content-disposition.js";
import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import { ExportQueue } from "./export.queue.js";
import { ExportService } from "./export.service.js";

@Controller("export")
export class ExportController {
  private readonly logger = new Logger(ExportController.name);

  constructor(
    @Inject(ExportService) private readonly exports: ExportService,
    @Inject(ExportQueue) private readonly queue: ExportQueue,
  ) {}

  @Get()
  async current(@CurrentUser() user: SessionUser, @Res() response: Response): Promise<void> {
    response.json(await this.exports.current(user.id));
  }

  @Post()
  @HttpCode(202)
  async request(
    @CurrentUser() user: SessionUser,
    @Body(new ZodValidationPipe(createExportSchema)) body: CreateExportInput,
  ): Promise<ExportDto> {
    const requested = await this.exports.request(user.id, body);

    if (requested.status === "PENDING") {
      await this.enqueue(requested.id);
    }

    return requested;
  }

  @Get("file")
  async file(@CurrentUser() user: SessionUser, @Res() response: Response): Promise<void> {
    const { body, byteSize, filename } = await this.exports.file(user.id);

    response.status(200).set({
      "Content-Type": "application/zip",
      "Content-Length": String(byteSize),
      "Content-Disposition": contentDisposition("attachment", filename),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });

    try {
      await pipeline(body, response);
    } catch (error) {
      this.logger.warn(`A download stopped before the end: ${String(error)}`);
    }
  }

  private async enqueue(exportId: string): Promise<void> {
    try {
      await this.queue.enqueue(exportId);
    } catch (error) {
      this.logger.error(`Export ${exportId} waits for the next sweep: ${String(error)}`);
    }
  }
}
