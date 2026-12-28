import {
  type AssetsQuery,
  assetsQuerySchema,
  type CreateAssetInput,
  createAssetSchema,
  type SessionUser,
  type UpdateAssetInput,
  updateAssetSchema,
} from "@naji/schemas";
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Query } from "@nestjs/common";

import { ZodValidationPipe } from "../../../shared/http/zod-validation.pipe.js";
import { CurrentUser } from "../../auth/session/current-user.decorator.js";
import { AssetsService } from "./assets.service.js";

@Controller("assets")
export class AssetsController {
  constructor(@Inject(AssetsService) private readonly assets: AssetsService) {}

  @Get()
  list(@CurrentUser() user: SessionUser, @Query(new ZodValidationPipe(assetsQuerySchema)) query: AssetsQuery) {
    return this.assets.list(user.id, query);
  }

  @Get(":id")
  get(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.assets.get(user.id, id);
  }

  @Post()
  create(@CurrentUser() user: SessionUser, @Body(new ZodValidationPipe(createAssetSchema)) body: CreateAssetInput) {
    return this.assets.create(user.id, body);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: SessionUser,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateAssetSchema)) body: UpdateAssetInput,
  ) {
    return this.assets.update(user.id, id, body);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.assets.delete(user.id, id);
  }
}
