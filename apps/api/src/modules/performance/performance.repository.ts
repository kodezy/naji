import type { Prisma } from "@naji/database";
import type {
  AssetRankingQuery,
  PerformanceFilters,
  PerformanceQuery,
  RankingQuery,
  ServiceRankingQuery,
  ServicesOverviewQuery,
} from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { containsText } from "../../shared/prisma/contains.js";
import { dateRange } from "../../shared/prisma/date-range.js";
import { anyOf, filtersWhere } from "../../shared/prisma/filters.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { assetTrades, recognizedRecords, recognizedSales, recordType } from "../../shared/prisma/recognized.js";

@Injectable()
export class PerformanceRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async totalsByType(userId: string, query: PerformanceQuery) {
    const groups = await this.prisma.transaction.groupBy({
      by: ["type"],
      where: this.where(userId, query, recognizedRecords),
      _sum: { total: true, profit: true },
    });

    return groups.map((group) => ({
      type: recordType(group.type),
      total: group._sum.total,
      profit: group._sum.profit,
    }));
  }

  async totalsByDay(userId: string, query: PerformanceQuery) {
    const groups = await this.prisma.transaction.groupBy({
      by: ["occurredOn", "type"],
      where: this.where(userId, query, recognizedRecords),
      _sum: { total: true, profit: true },
    });

    return groups.map((group) => ({
      occurredOn: group.occurredOn,
      type: recordType(group.type),
      total: group._sum.total,
      profit: group._sum.profit,
    }));
  }

  async totalsByCustomer(userId: string, query: RankingQuery) {
    const groups = await this.prisma.transaction.groupBy({
      by: ["customerId"],
      where: { ...this.where(userId, query, recognizedSales), customerId: anyOf(query.customerId) ?? { not: null } },
      _sum: { total: true, profit: true },
    });

    return groups.flatMap((group) =>
      group.customerId ? [{ customerId: group.customerId, total: group._sum.total, profit: group._sum.profit }] : [],
    );
  }

  async customerNames(userId: string, ids: string[]) {
    const customers = await this.prisma.customer.findMany({
      where: { userId, id: { in: ids } },
      select: { id: true, name: true },
    });

    return new Map(customers.map(({ id, name }) => [id, name]));
  }

  async communityMemberships(userId: string, customerIds: string[], communityIds: string[] | undefined) {
    const memberships = await this.prisma.customerCommunity.findMany({
      where: { userId, customerId: { in: customerIds }, communityId: anyOf(communityIds) },
      select: { customerId: true, community: { select: { id: true, name: true } } },
    });

    return memberships.map(({ customerId, community }) => ({
      customerId,
      communityId: community.id,
      name: community.name,
    }));
  }

  async salesByAsset(userId: string, query: AssetRankingQuery) {
    const groups = await this.prisma.transaction.groupBy({
      by: ["assetId"],
      where: { ...this.where(userId, query, assetTrades), type: "SELL" },
      _sum: { profit: true, total: true },
    });

    return groups.flatMap((group) =>
      group.assetId ? [{ assetId: group.assetId, profit: group._sum.profit, total: group._sum.total }] : [],
    );
  }

  async assetDetails(userId: string, ids: string[]) {
    const assets = await this.prisma.asset.findMany({
      where: { userId, id: { in: ids } },
      select: {
        id: true,
        name: true,
        gameId: true,
        game: { select: { name: true } },
        category: { select: { name: true } },
      },
    });

    return new Map(
      assets.map(({ id, name, gameId, game, category }) => [
        id,
        { name, gameId, game: game.name, category: category.name },
      ]),
    );
  }

  async salesByGame(userId: string, query: RankingQuery) {
    const groups = await this.prisma.transaction.groupBy({
      by: ["gameId"],
      where: this.where(userId, query, recognizedSales),
      _sum: { profit: true, total: true },
    });

    return groups.map(({ gameId, _sum }) => ({ gameId, profit: _sum.profit, total: _sum.total }));
  }

  async gameNames(userId: string, ids: string[]) {
    const games = await this.prisma.game.findMany({
      where: { userId, id: { in: ids } },
      select: { id: true, name: true },
    });

    return new Map(games.map(({ id, name }) => [id, name]));
  }

  async totalsByAssetAndType(userId: string, query: AssetRankingQuery) {
    const groups = await this.prisma.transaction.groupBy({
      by: ["assetId", "type"],
      where: this.where(userId, query, assetTrades),
      _sum: { profit: true, total: true },
    });

    return groups.flatMap(({ assetId, type, _sum }) =>
      assetId && type ? [{ assetId, type, profit: _sum.profit, total: _sum.total }] : [],
    );
  }

  async assetCategories(userId: string, ids: string[]) {
    const assets = await this.prisma.asset.findMany({
      where: { userId, id: { in: ids } },
      select: { id: true, categoryId: true, category: { select: { name: true } } },
    });

    return new Map(assets.map(({ id, categoryId, category }) => [id, { categoryId, name: category.name }]));
  }

  async completedServices(userId: string, query: ServiceRankingQuery) {
    const rows = await this.prisma.transaction.findMany({
      where: { ...this.where(userId, query, recognizedSales), recordKind: "SERVICE" },
      select: {
        total: true,
        serviceDetail: {
          select: {
            service: {
              select: {
                id: true,
                name: true,
                gameId: true,
                serviceCategoryId: true,
                game: { select: { name: true } },
                serviceCategory: { select: { name: true } },
              },
            },
          },
        },
      },
    });

    return rows.flatMap(({ total, serviceDetail }) =>
      serviceDetail
        ? [
            {
              serviceId: serviceDetail.service.id,
              serviceCategoryId: serviceDetail.service.serviceCategoryId,
              gameId: serviceDetail.service.gameId,
              game: serviceDetail.service.game.name,
              name: serviceDetail.service.name,
              category: serviceDetail.service.serviceCategory.name,
              total,
            },
          ]
        : [],
    );
  }

  servicesInProgress(userId: string, query: ServicesOverviewQuery) {
    return this.prisma.transaction.count({
      where: {
        userId,
        recordKind: "SERVICE",
        ...this.scopeWhere(query),
        ...this.searchWhere(query),
        serviceDetail: { is: { status: "IN_PROGRESS", ...this.serviceCategoryWhere(query) } },
      },
    });
  }

  async finishedServices(userId: string, query: ServicesOverviewQuery) {
    const rows = await this.prisma.transaction.findMany({
      where: {
        userId,
        recordKind: "SERVICE",
        ...this.scopeWhere(query),
        ...this.searchWhere(query),
        occurredOn: dateRange(query.from, query.to),
        serviceDetail: { is: { status: { in: ["COMPLETED", "CANCELED"] }, ...this.serviceCategoryWhere(query) } },
      },
      select: { serviceDetail: { select: { status: true } } },
    });

    return rows.flatMap(({ serviceDetail }) => (serviceDetail ? [serviceDetail] : []));
  }

  private where(
    userId: string,
    query: PerformanceQuery,
    scope: Prisma.TransactionWhereInput,
  ): Prisma.TransactionWhereInput {
    const serviceCategory = this.serviceCategoryWhere(query);

    return {
      userId,
      AND: [scope],
      ...this.scopeWhere(query),
      serviceDetail: serviceCategory ? { is: serviceCategory } : undefined,
      occurredOn: dateRange(query.from, query.to),
    };
  }

  private scopeWhere(filters: PerformanceFilters): Prisma.TransactionWhereInput {
    return {
      ...filtersWhere(filters),
      customerId: anyOf(filters.customerId),
      customer: filters.communityId
        ? { communities: { some: { communityId: anyOf(filters.communityId) } } }
        : undefined,
    };
  }

  private searchWhere({ q }: ServicesOverviewQuery): Prisma.TransactionWhereInput {
    if (!q) {
      return {};
    }

    const matches = containsText(q);

    return {
      OR: [
        { asset: { name: matches } },
        { customer: { name: matches } },
        { description: matches },
        { serviceDetail: { is: { service: { OR: [{ name: matches }, { serviceCategory: { name: matches } }] } } } },
      ],
    };
  }

  private serviceCategoryWhere({ serviceCategoryId }: PerformanceFilters): Prisma.ServiceDetailWhereInput | undefined {
    return serviceCategoryId ? { service: { serviceCategoryId: anyOf(serviceCategoryId) } } : undefined;
  }
}
