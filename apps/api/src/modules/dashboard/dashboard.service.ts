import type { Prisma } from "@naji/database";
import type {
  DashboardQuery,
  InventoryItem,
  InventoryQuery,
  Series,
  SeriesQuery,
  TopAsset,
  TopAssetsQuery,
  TopCustomer,
  TopCustomersQuery,
  Totals,
} from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { dateRange } from "../../shared/prisma/date-range.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { bucketStart, bucketsFor } from "./buckets.js";
import { toInventory, toSeries, toTopAssets, toTopCustomers, toTotals } from "./dashboard.mapper.js";

@Injectable()
export class DashboardService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async summary(userId: string, query: DashboardQuery): Promise<Totals> {
    return this.totals(userId, query, query.from, query.to);
  }

  async series(userId: string, query: SeriesQuery): Promise<Series> {
    const { granularity, starts } = bucketsFor(query.from, query.to, query.granularity);
    const groups = await this.prisma.transaction.groupBy({
      by: ["occurredOn", "type"],
      where: this.where(userId, query, query.from, query.to),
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
      where: { ...this.where(userId, query, query.from, query.to), customerId: query.customerId ?? { not: null } },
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
      where: { ...this.where(userId, query, query.from, query.to), type: "SELL" },
      _sum: { profit: true, total: true },
    });
    const assets = await this.prisma.asset.findMany({
      where: { userId, id: { in: groups.map(({ assetId }) => assetId) } },
      include: { category: true },
    });

    return toTopAssets(
      groups.map((group) => ({ assetId: group.assetId, profit: group._sum.profit, total: group._sum.total })),
      new Map(assets.map(({ id, name, category }) => [id, { name, category: category.name }])),
      query.metric,
      query.limit,
    );
  }

  async inventory(userId: string, query: InventoryQuery): Promise<InventoryItem[]> {
    const { gameId, accountId, worldId, categoryId, assetId } = query;
    const stocks = await this.prisma.stock.findMany({
      where: {
        userId,
        quantity: { gt: 0 },
        gameId,
        accountId,
        worldId,
        assetId,
        asset: categoryId ? { categoryId } : undefined,
      },
      include: { asset: { include: { category: true } } },
    });

    return toInventory(stocks);
  }

  private async totals(userId: string, filters: InventoryQuery, from: string, to: string) {
    const groups = await this.prisma.transaction.groupBy({
      by: ["type"],
      where: this.where(userId, filters, from, to),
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

  private where(userId: string, filters: InventoryQuery, from: string, to: string): Prisma.TransactionWhereInput {
    const { gameId, accountId, worldId, categoryId, assetId, customerId } = filters;

    return {
      userId,
      gameId,
      accountId,
      worldId,
      assetId,
      customerId,
      asset: categoryId ? { categoryId } : undefined,
      occurredOn: dateRange(from, to),
    };
  }
}
