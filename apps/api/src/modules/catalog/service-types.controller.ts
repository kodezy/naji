import {
  type CreateServiceTypeInput,
  createServiceTypeSchema,
  type GameScopedQuery,
  gameScopedQuerySchema,
  type SessionUser,
  type UpdateServiceTypeInput,
  updateServiceTypeSchema,
} from "@naji/schemas";
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Query } from "@nestjs/common";

import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import { CatalogService } from "./catalog.service.js";

@Controller("service-types")
export class ServiceTypesController {
  constructor(@Inject(CatalogService) private readonly catalog: CatalogService) {}

  @Get()
  list(@CurrentUser() user: SessionUser, @Query(new ZodValidationPipe(gameScopedQuerySchema)) query: GameScopedQuery) {
    return this.catalog.listServiceTypes(user.id, query);
  }

  @Get(":id")
  get(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.catalog.getServiceType(user.id, id);
  }

  @Post()
  create(
    @CurrentUser() user: SessionUser,
    @Body(new ZodValidationPipe(createServiceTypeSchema)) body: CreateServiceTypeInput,
  ) {
    return this.catalog.createServiceType(user.id, body);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: SessionUser,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateServiceTypeSchema)) body: UpdateServiceTypeInput,
  ) {
    return this.catalog.updateServiceType(user.id, id, body);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.catalog.deleteServiceType(user.id, id);
  }
}
