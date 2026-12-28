import {
  type CommunitiesQuery,
  type CreateCommunityInput,
  communitiesQuerySchema,
  createCommunitySchema,
  type SessionUser,
  type UpdateCommunityInput,
  updateCommunitySchema,
} from "@naji/schemas";
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Query } from "@nestjs/common";

import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe.js";
import { CurrentUser } from "../auth/session/current-user.decorator.js";
import { CommunitiesService } from "./communities.service.js";

@Controller("communities")
export class CommunitiesController {
  constructor(@Inject(CommunitiesService) private readonly communities: CommunitiesService) {}

  @Get()
  list(
    @CurrentUser() user: SessionUser,
    @Query(new ZodValidationPipe(communitiesQuerySchema)) query: CommunitiesQuery,
  ) {
    return this.communities.list(user.id, query);
  }

  @Post()
  create(
    @CurrentUser() user: SessionUser,
    @Body(new ZodValidationPipe(createCommunitySchema)) body: CreateCommunityInput,
  ) {
    return this.communities.create(user.id, body);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: SessionUser,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateCommunitySchema)) body: UpdateCommunityInput,
  ) {
    return this.communities.update(user.id, id, body);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@CurrentUser() user: SessionUser, @Param("id") id: string) {
    return this.communities.remove(user.id, id);
  }
}
