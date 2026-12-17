import type { Prisma } from "@naji/database";
import type { PerformanceQuery, RankingQuery } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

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
      _count: { _all: true },
      _sum: { total: true, profit: true },
    });

    return groups.map((group) => ({
      type: recordType(group.type),
      count: group._count._all,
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
      where: { ...this.where(userId, query, recognizedRecords), customerId: anyOf(query.customerId) ?? { not: null } },
      _count: { _all: true },
      _sum: { total: true, profit: true },
    });

    return groups.flatMap((group) =>
      group.customerId
        ? [
            {
              customerId: group.customerId,
              count: group._count._all,
              total: group._sum.total,
              profit: group._sum.profit,
            },
          ]
        : [],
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

  async salesByAsset(userId: string, query: RankingQuery) {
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

  async totalsByAssetAndType(userId: string, query: RankingQuery) {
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

  private where(
    userId: string,
    query: PerformanceQuery,
    scope: Prisma.TransactionWhereInput,
  ): Prisma.TransactionWhereInput {
    return {
      userId,
      AND: [scope],
      ...filtersWhere(query),
      customerId: anyOf(query.customerId),
      customer: query.communityId ? { communities: { some: { communityId: anyOf(query.communityId) } } } : undefined,
      occurredOn: dateRange(query.from, query.to),
    };
  }
}
