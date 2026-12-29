import {
  type BulkDeleteInput,
  bulkDeleteSchema,
  type CreateTransactionInput,
  createTransactionSchema,
  MAX_ATTACHMENT_BYTES,
  type SessionUser,
  type TransactionListQuery,
  type TransactionLocationQuery,
  transactionListQuerySchema,
  transactionLocationQuerySchema,
  type UpdateTransactionInput,
  updateTransactionSchema,
} from "@naji/schemas";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Response } from "express";
import { memoryStorage } from "multer";

import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe.js";
import { IdempotencyKey } from "../../shared/idempotency/idempotency-key.decorator.js";
import { CurrentUser } from "../auth/session/current-user.decorator.js";
import { TransactionMediaService } from "./media/transaction-media.service.js";
import { TransactionsService } from "./transactions.service.js";

@Controller("transactions")
export class TransactionsController {
  constructor(
    @Inject(TransactionsService) private readonly transactions: TransactionsService,
    @Inject(TransactionMediaService) private readonly media: TransactionMediaService,
  ) {}

  @Get()
  list(
    @CurrentUser() user: SessionUser,
    @Query(new ZodValidationPipe(transactionListQuerySchema)) query: TransactionListQuery,
  ) {
    return this.transactions.list(user.id, query);
  }

  @Get("suggestion")
  async suggestion(@CurrentUser() user: SessionUser, @Res() response: Response): Promise<void> {
    response.json(await this.transactions.suggestion(user.id));
  }

  @Get("media-usage")
  mediaUsage(@CurrentUser() user: SessionUser) {
    return this.media.usage(user.id);
  }

  @Get(":id/media/:mediaId")
  async getMedia(
    @CurrentUser() user: SessionUser,
    @Param("id") id: string,
    @Param("mediaId") mediaId: string,
    @Query("download") download: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    const file = await this.media.getMedia(user.id, id, mediaId, download === "1");

    response
      .status(200)
      .type(file.mediaType)
      .set({ "Content-Disposition": file.disposition, "X-Content-Type-Options": "nosniff" })
      .send(Buffer.from(file.bytes));
  }

  @Post(":id/media")
  @UseInterceptors(
    FileInterceptor("file", { storage: memoryStorage(), limits: { fileSize: MAX_ATTACHMENT_BYTES, files: 1 } }),
  )
  addMedia(
    @CurrentUser() user: SessionUser,
    @Param("id") id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body("operationId") operationId: string | undefined,
  ) {
    return this.media.addMedia(user.id, id, file, operationId);
  }

  @Delete(":id/media/:mediaId")
  @HttpCode(204)
  removeMedia(@CurrentUser() user: SessionUser, @Param("id") id: string, @Param("mediaId") mediaId: string) {
    return this.media.removeMedia(user.id, id, mediaId);
  }

  @Post("bulk-delete")
  @HttpCode(204)
  removeMany(@CurrentUser() user: SessionUser, @Body(new ZodValidationPipe(bulkDeleteSchema)) body: BulkDeleteInput) {
    return this.transactions.removeMany(user.id, body.ids);
  }

  @Get(":id/location")
  location(
    @CurrentUser() user: SessionUser,
    @Param("id") id: string,
    @Query(new ZodValidationPipe(transactionLocationQuerySchema)) query: TransactionLocationQuery,
  ) {
    return this.transactions.location(user.id, id, query);
  }

  @Get(":id")
  get(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.transactions.get(user.id, id);
  }

  @Post()
  create(
    @CurrentUser() user: SessionUser,
    @IdempotencyKey() key: string,
    @Body(new ZodValidationPipe(createTransactionSchema)) body: CreateTransactionInput,
  ) {
    return this.transactions.create(user.id, key, body);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: SessionUser,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateTransactionSchema)) body: UpdateTransactionInput,
  ) {
    return this.transactions.update(user.id, id, body);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.transactions.removeMany(user.id, [id]);
  }
}
