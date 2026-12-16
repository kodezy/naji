import type { InventoryAsset, InventoryBalance, InventoryBalanceQuery, InventoryQuery } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { byLocation, toInventory, toInventoryStock } from "./inventory.mapper.js";
import { InventoryRepository } from "./inventory.repository.js";

@Injectable()
export class InventoryService {
  constructor(@Inject(InventoryRepository) private readonly inventory: InventoryRepository) {}

  async list(userId: string, query: InventoryQuery): Promise<InventoryAsset[]> {
    return toInventory(await this.inventory.stocksInHand(userId, query));
  }

  async balance(userId: string, { accountId, assetId, serverId }: InventoryBalanceQuery): Promise<InventoryBalance> {
    const rows = await this.inventory.assetStocksInHand(userId, assetId);
    const stocks = rows.map(toInventoryStock).sort(byLocation);
    const selected = stocks.find(
      (stock) => stock.accountId === (accountId ?? null) && stock.serverId === (serverId ?? null),
    );

    if (!selected) {
      return { quantity: 0, cost: "0.00", averageCost: null, stocks };
    }

    return { quantity: selected.quantity, cost: selected.cost, averageCost: selected.averageCost, stocks };
  }
}
