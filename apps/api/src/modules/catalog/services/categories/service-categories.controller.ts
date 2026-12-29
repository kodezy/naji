import {
  type CreateServiceCategoryInput,
  createServiceCategorySchema,
  type DeleteCategoryQuery,
  deleteCategoryQuerySchema,
  type GameScopedQuery,
  gameScopedQuerySchema,
  type SessionUser,
  type UpdateServiceCategoryInput,
  updateServiceCategorySchema,
} from "@naji/schemas";
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Query } from "@nestjs/common";

import { ZodValidationPipe } from "../../../../shared/http/zod-validation.pipe.js";
import { CurrentUser } from "../../../auth/session/current-user.decorator.js";
import { ServiceCategoriesService } from "./service-categories.service.js";

@Controller("service-categories")
export class ServiceCategoriesController {
  constructor(@Inject(ServiceCategoriesService) private readonly serviceCategories: ServiceCategoriesService) {}

  @Get()
  list(@CurrentUser() user: SessionUser, @Query(new ZodValidationPipe(gameScopedQuerySchema)) query: GameScopedQuery) {
    return this.serviceCategories.list(user.id, query);
  }

  @Get(":id")
  get(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.serviceCategories.get(user.id, id);
  }

  @Post()
  create(
    @CurrentUser() user: SessionUser,
    @Body(new ZodValidationPipe(createServiceCategorySchema)) body: CreateServiceCategoryInput,
  ) {
    return this.serviceCategories.create(user.id, body);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: SessionUser,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateServiceCategorySchema)) body: UpdateServiceCategoryInput,
  ) {
    return this.serviceCategories.update(user.id, id, body);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(
    @CurrentUser() user: SessionUser,
    @Param("id") id: string,
    @Query(new ZodValidationPipe(deleteCategoryQuerySchema)) { moveTo }: DeleteCategoryQuery,
  ) {
    return this.serviceCategories.delete(user.id, id, moveTo);
  }
}
