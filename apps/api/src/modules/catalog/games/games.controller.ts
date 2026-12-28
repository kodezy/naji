import {
  type CreateGameInput,
  createGameSchema,
  type DeleteGameWithRecordsInput,
  deleteGameWithRecordsSchema,
  type SessionUser,
  type UpdateGameInput,
  updateGameSchema,
} from "@naji/schemas";
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post } from "@nestjs/common";

import { ZodValidationPipe } from "../../../shared/http/zod-validation.pipe.js";
import { CurrentUser } from "../../auth/current-user.decorator.js";
import { GamesService } from "./games.service.js";

@Controller("games")
export class GamesController {
  constructor(@Inject(GamesService) private readonly games: GamesService) {}

  @Get()
  list(@CurrentUser() user: SessionUser) {
    return this.games.list(user.id);
  }

  @Get(":id")
  get(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.games.get(user.id, id);
  }

  @Post()
  create(@CurrentUser() user: SessionUser, @Body(new ZodValidationPipe(createGameSchema)) body: CreateGameInput) {
    return this.games.create(user.id, body);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: SessionUser,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateGameSchema)) body: UpdateGameInput,
  ) {
    return this.games.update(user.id, id, body);
  }

  @Get(":id/deletion-impact")
  deletionImpact(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.games.deletionImpact(user.id, id);
  }

  @Post(":id/delete-with-records")
  @HttpCode(204)
  removeWithRecords(
    @CurrentUser() user: SessionUser,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(deleteGameWithRecordsSchema)) body: DeleteGameWithRecordsInput,
  ) {
    return this.games.deleteWithRecords(user.id, id, body);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.games.delete(user.id, id);
  }
}
