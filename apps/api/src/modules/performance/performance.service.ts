import type {
  PerformanceQuery,
  RankingQuery,
  Series,
  SeriesQuery,
  ServiceRankingQuery,
  ServicesOverview,
  ServicesOverviewQuery,
  TopAsset,
  TopCategory,
  TopCommunity,
  TopCustomer,
  TopGame,
  TopService,
  TopServiceCategory,
  Totals,
} from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { bucketsFor } from "./buckets.js";
import {
  toSeries,
  toServicesOverview,
  toTopAssets,
  toTopCategories,
  toTopCommunities,
  toTopCustomers,
  toTopGames,
  toTopServiceCategories,
  toTopServices,
  toTotals,
} from "./performance.mapper.js";
import { PerformanceRepository } from "./performance.repository.js";

@Injectable()
export class PerformanceService {
  constructor(@Inject(PerformanceRepository) private readonly performance: PerformanceRepository) {}

  async summary(userId: string, query: PerformanceQuery): Promise<Totals> {
    return toTotals(await this.performance.totalsByType(userId, query));
  }

  async series(userId: string, query: SeriesQuery): Promise<Series> {
    const { granularity, starts } = bucketsFor(query.from, query.to, query.granularity);

    return toSeries(granularity, starts, await this.performance.totalsByDay(userId, query));
  }

  async topCustomers(userId: string, query: RankingQuery): Promise<TopCustomer[]> {
    const groups = await this.performance.totalsByCustomer(userId, query);
    const names = await this.performance.customerNames(
      userId,
      groups.map(({ customerId }) => customerId),
    );

    return toTopCustomers(groups, names, query.metric, query.limit);
  }

  async topCommunities(userId: string, query: RankingQuery): Promise<TopCommunity[]> {
    const groups = await this.performance.totalsByCustomer(userId, query);
    const memberships = await this.performance.communityMemberships(
      userId,
      groups.map(({ customerId }) => customerId),
      query.communityId,
    );

    return toTopCommunities(groups, memberships, query.metric, query.limit);
  }

  async topAssets(userId: string, query: RankingQuery): Promise<TopAsset[]> {
    const groups = await this.performance.salesByAsset(userId, query);
    const details = await this.performance.assetDetails(
      userId,
      groups.map(({ assetId }) => assetId),
    );

    return toTopAssets(groups, details, query.metric, query.limit);
  }

  async topGames(userId: string, query: RankingQuery): Promise<TopGame[]> {
    const groups = await this.performance.salesByGame(userId, query);
    const names = await this.performance.gameNames(
      userId,
      groups.map(({ gameId }) => gameId),
    );

    return toTopGames(
      groups.map(({ gameId, profit, total }) => ({ gameId, value: query.metric === "profit" ? profit : total })),
      names,
      query.limit,
    );
  }

  async topCategories(userId: string, query: RankingQuery): Promise<TopCategory[]> {
    const groups = await this.performance.totalsByAssetAndType(userId, query);
    const categories = await this.performance.assetCategories(
      userId,
      groups.map(({ assetId }) => assetId),
    );

    return toTopCategories(
      groups.flatMap(({ assetId, type, profit, total }) => {
        const category = categories.get(assetId);

        return category ? [{ ...category, type, value: query.metric === "profit" ? profit : total }] : [];
      }),
      query.limit,
    );
  }

  async topServices(userId: string, query: ServiceRankingQuery): Promise<TopService[]> {
    return toTopServices(await this.performance.completedServices(userId, query), query.limit);
  }

  async topServiceCategories(userId: string, query: ServiceRankingQuery): Promise<TopServiceCategory[]> {
    return toTopServiceCategories(await this.performance.completedServices(userId, query), query.limit);
  }

  async servicesOverview(userId: string, query: ServicesOverviewQuery): Promise<ServicesOverview> {
    return toServicesOverview(
      await this.performance.servicesInProgress(userId, query),
      await this.performance.finishedServices(userId, query),
    );
  }
}
