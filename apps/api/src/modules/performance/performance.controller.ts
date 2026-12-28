import {
  type AssetRankingQuery,
  assetRankingQuerySchema,
  type PerformanceQuery,
  performanceQuerySchema,
  type RankingQuery,
  rankingQuerySchema,
  type SeriesQuery,
  type ServiceRankingQuery,
  type ServicesOverviewQuery,
  type SessionUser,
  seriesQuerySchema,
  serviceRankingQuerySchema,
  servicesOverviewQuerySchema,
} from "@naji/schemas";
import { Controller, Get, Inject, Query } from "@nestjs/common";

import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe.js";
import { CurrentUser } from "../auth/session/current-user.decorator.js";
import { PerformanceService } from "./performance.service.js";

@Controller("performance")
export class PerformanceController {
  constructor(@Inject(PerformanceService) private readonly performance: PerformanceService) {}

  @Get("summary")
  summary(
    @CurrentUser() user: SessionUser,
    @Query(new ZodValidationPipe(performanceQuerySchema)) query: PerformanceQuery,
  ) {
    return this.performance.summary(user.id, query);
  }

  @Get("series")
  series(@CurrentUser() user: SessionUser, @Query(new ZodValidationPipe(seriesQuerySchema)) query: SeriesQuery) {
    return this.performance.series(user.id, query);
  }

  @Get("top-customers")
  topCustomers(
    @CurrentUser() user: SessionUser,
    @Query(new ZodValidationPipe(rankingQuerySchema)) query: RankingQuery,
  ) {
    return this.performance.topCustomers(user.id, query);
  }

  @Get("top-communities")
  topCommunities(
    @CurrentUser() user: SessionUser,
    @Query(new ZodValidationPipe(rankingQuerySchema)) query: RankingQuery,
  ) {
    return this.performance.topCommunities(user.id, query);
  }

  @Get("top-assets")
  topAssets(
    @CurrentUser() user: SessionUser,
    @Query(new ZodValidationPipe(assetRankingQuerySchema)) query: AssetRankingQuery,
  ) {
    return this.performance.topAssets(user.id, query);
  }

  @Get("top-games")
  topGames(@CurrentUser() user: SessionUser, @Query(new ZodValidationPipe(rankingQuerySchema)) query: RankingQuery) {
    return this.performance.topGames(user.id, query);
  }

  @Get("top-categories")
  topCategories(
    @CurrentUser() user: SessionUser,
    @Query(new ZodValidationPipe(assetRankingQuerySchema)) query: AssetRankingQuery,
  ) {
    return this.performance.topCategories(user.id, query);
  }

  @Get("top-services")
  topServices(
    @CurrentUser() user: SessionUser,
    @Query(new ZodValidationPipe(serviceRankingQuerySchema)) query: ServiceRankingQuery,
  ) {
    return this.performance.topServices(user.id, query);
  }

  @Get("top-service-categories")
  topServiceCategories(
    @CurrentUser() user: SessionUser,
    @Query(new ZodValidationPipe(serviceRankingQuerySchema)) query: ServiceRankingQuery,
  ) {
    return this.performance.topServiceCategories(user.id, query);
  }

  @Get("services-overview")
  servicesOverview(
    @CurrentUser() user: SessionUser,
    @Query(new ZodValidationPipe(servicesOverviewQuerySchema)) query: ServicesOverviewQuery,
  ) {
    return this.performance.servicesOverview(user.id, query);
  }
}
