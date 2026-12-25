import {
  type CreateGameInput,
  createGameSchema,
  type DeleteGameWithRecordsInput,
  deleteGameWithRecordsSchema,
  type GameAssetsQuery,
  gameAssetsQuerySchema,
  type LinkGameInput,
  linkGameSchema,
  type SessionUser,
  type UpdateGameInput,
  updateGameSchema,
} from "@naji/schemas";
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Put, Query } from "@nestjs/common";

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

  @Get(":id/assets")
  assets(
    @CurrentUser() user: SessionUser,
    @Param("id") id: string,
    @Query(new ZodValidationPipe(gameAssetsQuerySchema)) query: GameAssetsQuery,
  ) {
    return this.catalog.pageAssets(user.id, id, query);
  }

  @Put(":id/reference")
  link(
    @CurrentUser() user: SessionUser,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(linkGameSchema)) body: LinkGameInput,
  ) {
    return this.catalog.linkGame(user.id, id, body);
  }

  @Delete(":id/reference")
  @HttpCode(204)
  async unlink(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    await this.catalog.unlinkGame(user.id, id);
  }

  @Get(":id/deletion-impact")
  deletionImpact(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.catalog.gameDeletionImpact(user.id, id);
  }

  @Post(":id/delete-with-records")
  @HttpCode(204)
  removeWithRecords(
    @CurrentUser() user: SessionUser,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(deleteGameWithRecordsSchema)) body: DeleteGameWithRecordsInput,
  ) {
    return this.catalog.deleteGameWithRecords(user.id, id, body);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.catalog.deleteGame(user.id, id);
  }
}
