import type { InventoryItem, InventoryQuery } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { anyOf } from "../../shared/prisma/any-of.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { toInventory } from "./inventory.mapper.js";

@Injectable()
export class InventoryService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async list(
    userId: string,
    { gameId, accountId, worldId, categoryId, assetId }: InventoryQuery,
  ): Promise<InventoryItem[]> {
    const stocks = await this.prisma.stock.findMany({
      where: {
        userId,
        quantity: { not: 0 },
        gameId: anyOf(gameId),
        accountId: anyOf(accountId),
        worldId: anyOf(worldId),
        assetId: anyOf(assetId),
        asset: categoryId ? { categoryId: anyOf(categoryId) } : undefined,
      },
      include: {
        account: { select: { name: true } },
        world: { select: { name: true } },
        game: { select: { name: true } },
        asset: { select: { name: true, category: { select: { name: true, icon: true } } } },
      },
    });

    return toInventory(stocks);
  }
}
