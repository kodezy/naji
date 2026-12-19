import type { InventoryBalanceQuery, InventoryQuery } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { fromIsoDateTime } from "../../shared/date/iso-date.js";
import { filtersWhere } from "../../shared/prisma/filters.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";

@Injectable()
export class InventoryRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  stocksInHand(userId: string, query: InventoryQuery) {
    return this.prisma.stock.findMany({
      where: { userId, quantity: { gt: 0n }, ...filtersWhere(query) },
      select: {
        assetId: true,
        gameId: true,
        accountId: true,
        serverId: true,
        quantity: true,
        cost: true,
        account: { select: { name: true } },
        server: { select: { name: true } },
        game: { select: { name: true } },
        asset: { select: { name: true, category: { select: { name: true, icon: true } } } },
      },
    });
  }

  async quantityAtDate(userId: string, { accountId, assetId, serverId }: InventoryBalanceQuery, occurredOn: string) {
    const entry = await this.prisma.transaction.findFirst({
      where: {
        userId,
        occurredOn: { lte: fromIsoDateTime(occurredOn) },
        stock: { userId, assetId, accountId: accountId ?? null, serverId: serverId ?? null },
      },
      orderBy: [{ occurredOn: "desc" }, { sequence: "desc" }],
      select: { balanceQuantity: true },
    });

    return entry?.balanceQuantity ?? 0n;
  }

  async tradeDates(userId: string, assetIds: string[]) {
    const groups = await this.prisma.transaction.groupBy({
      by: ["assetId", "type"],
      where: { userId, assetId: { in: assetIds } },
      _min: { occurredOn: true },
      _max: { occurredOn: true },
    });

    return groups.flatMap(({ assetId, type, _min, _max }) =>
      assetId && type && _min.occurredOn && _max.occurredOn
        ? [{ assetId, type, first: _min.occurredOn, last: _max.occurredOn }]
        : [],
    );
  }

  assetStocksInHand(userId: string, assetId: string) {
    return this.prisma.stock.findMany({
      where: { userId, assetId, quantity: { gt: 0n } },
      select: {
        accountId: true,
        serverId: true,
        quantity: true,
        cost: true,
        account: { select: { name: true } },
        server: { select: { name: true } },
      },
    });
  }
}
