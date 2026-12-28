import {
  type CreateAccountInput,
  createAccountSchema,
  type GameScopedQuery,
  gameScopedQuerySchema,
  type SessionUser,
  type UpdateAccountInput,
  updateAccountSchema,
} from "@naji/schemas";
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Query } from "@nestjs/common";

import { ZodValidationPipe } from "../../../shared/http/zod-validation.pipe.js";
import { CurrentUser } from "../../auth/session/current-user.decorator.js";
import { AccountsService } from "./accounts.service.js";

@Controller("accounts")
export class AccountsController {
  constructor(@Inject(AccountsService) private readonly accounts: AccountsService) {}

  @Get()
  list(@CurrentUser() user: SessionUser, @Query(new ZodValidationPipe(gameScopedQuerySchema)) query: GameScopedQuery) {
    return this.accounts.list(user.id, query);
  }

  @Get(":id")
  get(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.accounts.get(user.id, id);
  }

  @Post()
  create(@CurrentUser() user: SessionUser, @Body(new ZodValidationPipe(createAccountSchema)) body: CreateAccountInput) {
    return this.accounts.create(user.id, body);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: SessionUser,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateAccountSchema)) body: UpdateAccountInput,
  ) {
    return this.accounts.update(user.id, id, body);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.accounts.delete(user.id, id);
  }
}
