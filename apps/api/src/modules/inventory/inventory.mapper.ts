import {
  type CategoryIcon,
  categoryIconSchema,
  INVENTORY_COST_SCALE,
  type InventoryAsset,
  type InventoryStock,
} from "@naji/schemas";

import { type Amount, Decimal } from "../../shared/money/decimal.js";
import { toSafeInteger } from "../../shared/money/quantity.js";

const DAY_MS = 86_400_000;

type StockPileRow = {
  accountId: string | null;
  serverId: string | null;
  quantity: bigint;
  cost: Amount;
  account: { name: string } | null;
  server: { name: string } | null;
};

export type StockRow = StockPileRow & {
  assetId: string;
  gameId: string;
  game: { name: string };
  asset: { name: string; category: { name: string; icon: string } };
};

export type TradeDates = { assetId: string; type: "BUY" | "SELL"; first: Date; last: Date };

type AssetEntry = {
  name: string;
  category: string;
  categoryIcon: CategoryIcon;
  gameId: string;
  game: string;
  quantity: bigint;
  cost: Decimal;
  stocks: InventoryStock[];
};

export function toInventory(stocks: StockRow[], trades: TradeDates[], now: Date): InventoryAsset[] {
  const byAsset = new Map<string, AssetEntry>();

  for (const stock of stocks) {
    const entry = byAsset.get(stock.assetId) ?? {
      name: stock.asset.name,
      category: stock.asset.category.name,
      categoryIcon: categoryIconSchema.parse(stock.asset.category.icon),
      gameId: stock.gameId,
      game: stock.game.name,
      quantity: 0n,
      cost: new Decimal(0),
      stocks: [],
    };

    entry.quantity += stock.quantity;
    entry.cost = entry.cost.plus(costOf(stock));
    entry.stocks.push(toInventoryStock(stock));
    byAsset.set(stock.assetId, entry);
  }

  return [...byAsset.entries()]
    .map(([assetId, { quantity, cost, stocks: assetStocks, ...asset }]) => ({
      assetId,
      ...asset,
      quantity: toSafeInteger(quantity),
      cost: cost.toFixed(INVENTORY_COST_SCALE),
      averageCost: averageCost(cost, quantity),
      idleDays: idleDays(
        trades.filter((trade) => trade.assetId === assetId),
        now,
      ),
      stocks: assetStocks.sort(byLocation),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function toInventoryStock(stock: StockPileRow): InventoryStock {
  const cost = costOf(stock);

  return {
    accountId: stock.accountId,
    account: stock.account?.name ?? null,
    serverId: stock.serverId,
    server: stock.server?.name ?? null,
    quantity: toSafeInteger(stock.quantity),
    cost: money(cost),
    averageCost: averageCost(cost, stock.quantity),
  };
}

export function byLocation(a: InventoryStock, b: InventoryStock): number {
  return (a.account ?? "").localeCompare(b.account ?? "") || (a.server ?? "").localeCompare(b.server ?? "");
}

function idleDays(trades: TradeDates[], now: Date): number {
  const sale = trades.find(({ type }) => type === "SELL");
  const since = sale?.last ?? trades.find(({ type }) => type === "BUY")?.first;

  return since ? Math.max(0, Math.floor((now.getTime() - since.getTime()) / DAY_MS)) : 0;
}

function costOf(stock: StockPileRow): Decimal {
  return new Decimal(stock.cost?.toString() ?? 0);
}

function averageCost(cost: Decimal, quantity: bigint): string {
  return money(cost.dividedBy(quantity.toString()));
}

function money(value: Decimal): string {
  return value.toFixed(2);
}
