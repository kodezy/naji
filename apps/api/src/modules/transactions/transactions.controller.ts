import {
  type CreateTransactionInput,
  createTransactionSchema,
  type SessionUser,
  type UpdateTransactionInput,
  updateTransactionSchema,
} from "@naji/schemas";
import { Body, Controller, Delete, HttpCode, Inject, Param, Patch, Post } from "@nestjs/common";

import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import { IdempotencyKey } from "./idempotency/idempotency-key.decorator.js";
import { TransactionsService } from "./transactions.service.js";

@Controller("transactions")
export class TransactionsController {
  constructor(@Inject(TransactionsService) private readonly transactions: TransactionsService) {}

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
