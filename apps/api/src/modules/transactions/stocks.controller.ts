import { type BalanceQuery, balanceQuerySchema, type SessionUser } from "@naji/schemas";
import { Controller, Get, Inject, Query } from "@nestjs/common";

import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import { TransactionsService } from "./transactions.service.js";

@Controller("stocks")
export class StocksController {
  constructor(@Inject(TransactionsService) private readonly transactions: TransactionsService) {}

  @Get("balance")
  balance(@CurrentUser() user: SessionUser, @Query(new ZodValidationPipe(balanceQuerySchema)) query: BalanceQuery) {
    return this.transactions.balance(user.id, query);
  }
}
