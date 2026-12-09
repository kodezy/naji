import {
  type CreateCategoryInput,
  createCategorySchema,
  type GameScopedQuery,
  gameScopedQuerySchema,
  type SessionUser,
  type UpdateCategoryInput,
  updateCategorySchema,
} from "@naji/schemas";
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Query } from "@nestjs/common";

import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import { CatalogService } from "./catalog.service.js";

@Controller("categories")
export class CategoriesController {
  constructor(@Inject(CatalogService) private readonly catalog: CatalogService) {}

  @Get()
  list(@CurrentUser() user: SessionUser, @Query(new ZodValidationPipe(gameScopedQuerySchema)) query: GameScopedQuery) {
    return this.catalog.listCategories(user.id, query);
  }

  @Get(":id")
  get(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.catalog.getCategory(user.id, id);
  }

  @Post()
  create(
    @CurrentUser() user: SessionUser,
    @Body(new ZodValidationPipe(createCategorySchema)) body: CreateCategoryInput,
  ) {
    return this.catalog.createCategory(user.id, body);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: SessionUser,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateCategorySchema)) body: UpdateCategoryInput,
  ) {
    return this.catalog.updateCategory(user.id, id, body);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.catalog.deleteCategory(user.id, id);
  }
}
