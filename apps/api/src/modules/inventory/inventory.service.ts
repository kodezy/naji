import type { InventoryAsset, InventoryBalance, InventoryBalanceQuery, InventoryQuery } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { toSafeInteger } from "../../shared/money/quantity.js";
import { byLocation, toInventory, toInventoryStock } from "./inventory.mapper.js";
import { InventoryRepository } from "./inventory.repository.js";

@Injectable()
export class InventoryService {
  constructor(@Inject(InventoryRepository) private readonly inventory: InventoryRepository) {}

  async list(userId: string, query: InventoryQuery): Promise<InventoryAsset[]> {
    const stocks = await this.inventory.stocksInHand(userId, query);
    const trades = await this.inventory.tradeDates(userId, [...new Set(stocks.map(({ assetId }) => assetId))]);

    return toInventory(stocks, trades, new Date());
  }

  async balance(userId: string, query: InventoryBalanceQuery): Promise<InventoryBalance> {
    const { accountId, assetId, occurredOn, serverId } = query;
    const [rows, historicalQuantity] = await Promise.all([
      this.inventory.assetStocksInHand(userId, assetId),
      occurredOn === undefined ? undefined : this.inventory.quantityAtDate(userId, query, occurredOn),
    ]);
    const atDate = historicalQuantity === undefined ? {} : { quantityAtDate: toSafeInteger(historicalQuantity) };
    const stocks = rows.map(toInventoryStock).sort(byLocation);
    const selected = stocks.find(
      (stock) => stock.accountId === (accountId ?? null) && stock.serverId === (serverId ?? null),
    );

    if (!selected) {
      return { quantity: 0, cost: "0.00", averageCost: null, stocks, ...atDate };
    }

    return { quantity: selected.quantity, cost: selected.cost, averageCost: selected.averageCost, stocks, ...atDate };
  }
}
