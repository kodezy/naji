import type { InventoryQuery } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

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
