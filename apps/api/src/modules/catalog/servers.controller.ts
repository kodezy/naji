import {
  type CreateServerInput,
  createServerSchema,
  type GameScopedQuery,
  gameScopedQuerySchema,
  type SessionUser,
  type UpdateServerInput,
  updateServerSchema,
} from "@naji/schemas";
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Query } from "@nestjs/common";

import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import { CatalogService } from "./catalog.service.js";

@Controller("servers")
export class ServersController {
  constructor(@Inject(CatalogService) private readonly catalog: CatalogService) {}

  @Get()
  list(@CurrentUser() user: SessionUser, @Query(new ZodValidationPipe(gameScopedQuerySchema)) query: GameScopedQuery) {
    return this.catalog.listServers(user.id, query);
  }

  @Get(":id")
  get(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.catalog.getServer(user.id, id);
  }

  @Post()
  create(@CurrentUser() user: SessionUser, @Body(new ZodValidationPipe(createServerSchema)) body: CreateServerInput) {
    return this.catalog.createServer(user.id, body);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: SessionUser,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateServerSchema)) body: UpdateServerInput,
  ) {
    return this.catalog.updateServer(user.id, id, body);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.catalog.deleteServer(user.id, id);
  }
}
