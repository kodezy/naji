import {
  type CreateServiceInput,
  createServiceSchema,
  type GameScopedQuery,
  gameScopedQuerySchema,
  type SessionUser,
  type UpdateServiceInput,
  updateServiceSchema,
} from "@naji/schemas";
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Query } from "@nestjs/common";

import { ZodValidationPipe } from "../../../shared/http/zod-validation.pipe.js";
import { CurrentUser } from "../../auth/session/current-user.decorator.js";
import { ServicesService } from "./services.service.js";

@Controller("services")
export class ServicesController {
  constructor(@Inject(ServicesService) private readonly services: ServicesService) {}

  @Get()
  list(@CurrentUser() user: SessionUser, @Query(new ZodValidationPipe(gameScopedQuerySchema)) query: GameScopedQuery) {
    return this.services.list(user.id, query);
  }

  @Get(":id")
  get(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.services.get(user.id, id);
  }

  @Post()
  create(@CurrentUser() user: SessionUser, @Body(new ZodValidationPipe(createServiceSchema)) body: CreateServiceInput) {
    return this.services.create(user.id, body);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: SessionUser,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateServiceSchema)) body: UpdateServiceInput,
  ) {
    return this.services.update(user.id, id, body);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.services.delete(user.id, id);
  }
}
