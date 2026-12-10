import {
  type DashboardQuery,
  dashboardQuerySchema,
  type SeriesQuery,
  type SessionUser,
  seriesQuerySchema,
  type TopAssetsQuery,
  type TopCustomersQuery,
  topAssetsQuerySchema,
  topCustomersQuerySchema,
} from "@naji/schemas";
import { Controller, Get, Inject, Query } from "@nestjs/common";

import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe.js";
import { CurrentUser } from "../auth/current-user.decorator.js";
import { DashboardService } from "./dashboard.service.js";

@Controller("dashboard")
export class DashboardController {
  constructor(@Inject(DashboardService) private readonly dashboard: DashboardService) {}

  @Get("summary")
  summary(@CurrentUser() user: SessionUser, @Query(new ZodValidationPipe(dashboardQuerySchema)) query: DashboardQuery) {
    return this.dashboard.summary(user.id, query);
  }

  @Get("series")
  series(@CurrentUser() user: SessionUser, @Query(new ZodValidationPipe(seriesQuerySchema)) query: SeriesQuery) {
    return this.dashboard.series(user.id, query);
  }

  @Get("top-customers")
  topCustomers(
    @CurrentUser() user: SessionUser,
    @Query(new ZodValidationPipe(topCustomersQuerySchema)) query: TopCustomersQuery,
  ) {
    return this.dashboard.topCustomers(user.id, query);
  }

  @Get("top-assets")
  topAssets(
    @CurrentUser() user: SessionUser,
    @Query(new ZodValidationPipe(topAssetsQuerySchema)) query: TopAssetsQuery,
  ) {
    return this.dashboard.topAssets(user.id, query);
  }

  @Get("profit-by-game")
  profitByGame(
    @CurrentUser() user: SessionUser,
    @Query(new ZodValidationPipe(dashboardQuerySchema)) query: DashboardQuery,
  ) {
    return this.dashboard.profitByGame(user.id, query);
  }

  @Get("profit-by-category")
  profitByCategory(
    @CurrentUser() user: SessionUser,
    @Query(new ZodValidationPipe(dashboardQuerySchema)) query: DashboardQuery,
  ) {
    return this.dashboard.profitByCategory(user.id, query);
  }
}
