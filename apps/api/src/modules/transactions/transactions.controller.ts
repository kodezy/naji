import {
  type CreateTransactionInput,
  createTransactionSchema,
  type SessionUser,
  type TransactionListQuery,
  transactionListQuerySchema,
  type UpdateTransactionInput,
  updateTransactionSchema,
} from "@naji/schemas";
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Query, Res } from "@nestjs/common";
import type { Response } from "express";

import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import { IdempotencyKey } from "./idempotency/idempotency-key.decorator.js";
import { TransactionsService } from "./transactions.service.js";

@Controller("transactions")
export class TransactionsController {
  constructor(@Inject(TransactionsService) private readonly transactions: TransactionsService) {}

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
    return this.transactions.remove(user.id, id);
  }
}
