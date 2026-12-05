import {
  type CreateGameInput,
  createGameSchema,
  type SessionUser,
  type SetCurrencyInput,
  setCurrencySchema,
  type UpdateGameInput,
  updateGameSchema,
} from "@naji/schemas";
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Put } from "@nestjs/common";

import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import { CatalogService } from "./catalog.service.js";

@Controller("games")
export class GamesController {
  constructor(@Inject(CatalogService) private readonly catalog: CatalogService) {}

  @Get()
  list(@CurrentUser() user: SessionUser) {
    return this.catalog.listGames(user.id);
  }

  @Get(":id")
  get(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.catalog.getGame(user.id, id);
  }

  @Post()
  create(@CurrentUser() user: SessionUser, @Body(new ZodValidationPipe(createGameSchema)) body: CreateGameInput) {
    return this.catalog.createGame(user.id, body);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: SessionUser,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateGameSchema)) body: UpdateGameInput,
  ) {
    return this.catalog.updateGame(user.id, id, body);
  }

  @Put(":id/currency")
  setCurrency(
    @CurrentUser() user: SessionUser,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(setCurrencySchema)) body: SetCurrencyInput,
  ) {
    return this.catalog.setCurrency(user.id, id, body);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.catalog.deleteGame(user.id, id);
  }
}
