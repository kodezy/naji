import type { Prisma } from "@naji/database";
import type {
  PerformanceQuery,
  Series,
  SeriesQuery,
  TopAsset,
  TopAssetsQuery,
  TopCategoriesQuery,
  TopCategory,
  TopCustomer,
  TopCustomersQuery,
  TopGame,
  TopGamesQuery,
  Totals,
} from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { dateRange } from "../../shared/prisma/date-range.js";
import { anyOf, filtersWhere } from "../../shared/prisma/filters.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { bucketStart, bucketsFor } from "./buckets.js";
import { toSeries, toTopAssets, toTopCategories, toTopCustomers, toTopGames, toTotals } from "./performance.mapper.js";

@Injectable()
export class PerformanceService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async summary(userId: string, query: PerformanceQuery): Promise<Totals> {
    const groups = await this.prisma.transaction.groupBy({
      by: ["type"],
      where: this.where(userId, query),
      _count: { _all: true },
      _sum: { total: true, profit: true },
    });

    return toTotals(
      groups.map((group) => ({
        type: group.type,
        count: group._count._all,
        total: group._sum.total,
        profit: group._sum.profit,
      })),
    );
  }

  async series(userId: string, query: SeriesQuery): Promise<Series> {
    const { granularity, starts } = bucketsFor(query.from, query.to, query.granularity);
    const groups = await this.prisma.transaction.groupBy({
      by: ["occurredOn", "type"],
      where: this.where(userId, query),
      _sum: { total: true, profit: true },
    });

    return toSeries(
      granularity,
      starts,
      groups.map((group) => ({
        occurredOn: group.occurredOn,
        type: group.type,
        total: group._sum.total,
        profit: group._sum.profit,
      })),
      (date) => bucketStart(date, granularity),
    );
  }

  async topCustomers(userId: string, query: TopCustomersQuery): Promise<TopCustomer[]> {
    const groups = await this.prisma.transaction.groupBy({
      by: ["customerId"],
      where: { ...this.where(userId, query), customerId: anyOf(query.customerId) ?? { not: null } },
      _count: { _all: true },
      _sum: { total: true, profit: true },
    });
    const customers = await this.prisma.customer.findMany({
      where: { userId, id: { in: groups.flatMap(({ customerId }) => (customerId ? [customerId] : [])) } },
      select: { id: true, name: true },
    });

    return toTopCustomers(
      groups.flatMap((group) =>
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
      ),
      new Map(customers.map(({ id, name }) => [id, name])),
      query.metric,
      query.limit,
    );
  }

  async topAssets(userId: string, query: TopAssetsQuery): Promise<TopAsset[]> {
    const groups = await this.prisma.transaction.groupBy({
      by: ["assetId"],
      where: { ...this.where(userId, query), type: "SELL" },
      _sum: { profit: true, total: true },
    });
    const assets = await this.prisma.asset.findMany({
      where: { userId, id: { in: groups.map(({ assetId }) => assetId) } },
      select: {
        id: true,
        name: true,
        gameId: true,
        game: { select: { name: true } },
        category: { select: { name: true } },
      },
    });

    return toTopAssets(
      groups.map((group) => ({ assetId: group.assetId, profit: group._sum.profit, total: group._sum.total })),
      new Map(
        assets.map(({ id, name, gameId, game, category }) => [
          id,
          { name, gameId, game: game.name, category: category.name },
        ]),
      ),
      query.metric,
      query.limit,
    );
  }

  async topGames(userId: string, query: TopGamesQuery): Promise<TopGame[]> {
    const groups = await this.prisma.transaction.groupBy({
      by: ["gameId"],
      where: { ...this.where(userId, query), type: "SELL" },
      _sum: { profit: true, total: true },
    });
    const games = await this.prisma.game.findMany({
      where: { userId, id: { in: groups.map(({ gameId }) => gameId) } },
      select: { id: true, name: true },
    });

    return toTopGames(
      groups.map(({ gameId, _sum }) => ({ gameId, value: query.metric === "profit" ? _sum.profit : _sum.total })),
      new Map(games.map(({ id, name }) => [id, name])),
      query.limit,
    );
  }

  async topCategories(userId: string, query: TopCategoriesQuery): Promise<TopCategory[]> {
    const groups = await this.prisma.transaction.groupBy({
      by: ["assetId", "type"],
      where: this.where(userId, query),
      _sum: { profit: true, total: true },
    });
    const assets = await this.prisma.asset.findMany({
      where: { userId, id: { in: groups.map(({ assetId }) => assetId) } },
      select: { id: true, categoryId: true, category: { select: { name: true } } },
    });
    const names = new Map(assets.map(({ id, categoryId, category }) => [id, { categoryId, name: category.name }]));

    return toTopCategories(
      groups.flatMap(({ assetId, type, _sum }) => {
        const category = names.get(assetId);

        return category ? [{ ...category, type, value: query.metric === "profit" ? _sum.profit : _sum.total }] : [];
      }),
      query.limit,
    );
  }

  private where(userId: string, query: PerformanceQuery): Prisma.TransactionWhereInput {
    return {
      userId,
      ...filtersWhere(query),
      customerId: anyOf(query.customerId),
      occurredOn: dateRange(query.from, query.to),
    };
  }
}
