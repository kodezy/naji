import type { InventoryAsset, InventoryQuery } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { filtersWhere } from "../../shared/prisma/filters.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { toInventory } from "./inventory.mapper.js";

@Injectable()
export class InventoryService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async list(userId: string, query: InventoryQuery): Promise<InventoryAsset[]> {
    const stocks = await this.prisma.stock.findMany({
      where: { userId, quantity: { not: 0 }, ...filtersWhere(query) },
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

    return toInventory(stocks);
  }
}
