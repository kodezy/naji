import { type CategoryIcon, categoryIconSchema, type InventoryAsset, type InventoryStock } from "@naji/schemas";

import { type Amount, Decimal } from "../../shared/money/decimal.js";

export type StockRow = {
  assetId: string;
  accountId: string | null;
  serverId: string | null;
  quantity: bigint;
  cost: Amount;
  account: { name: string } | null;
  server: { name: string } | null;
  game: { name: string };
  asset: { name: string; category: { name: string; icon: string } };
};

type AssetEntry = {
  name: string;
  category: string;
  categoryIcon: CategoryIcon;
  game: string;
  quantity: bigint;
  cost: Decimal;
  stocks: InventoryStock[];
};

export function toInventory(stocks: StockRow[]): InventoryAsset[] {
  const byAsset = new Map<string, AssetEntry>();

  for (const stock of stocks) {
    const cost = new Decimal(stock.cost?.toString() ?? 0);
    const entry = byAsset.get(stock.assetId) ?? {
      name: stock.asset.name,
      category: stock.asset.category.name,
      categoryIcon: categoryIconSchema.parse(stock.asset.category.icon),
      game: stock.game.name,
      quantity: 0n,
      cost: new Decimal(0),
      stocks: [],
    };

    entry.quantity += stock.quantity;
    entry.cost = entry.cost.plus(cost);
    entry.stocks.push({
      accountId: stock.accountId,
      account: stock.account?.name ?? null,
      serverId: stock.serverId,
      server: stock.server?.name ?? null,
      quantity: Number(stock.quantity),
      cost: money(cost),
      averageCost: averageCost(cost, stock.quantity),
    });
    byAsset.set(stock.assetId, entry);
  }

  return [...byAsset.entries()]
    .flatMap(([assetId, { quantity, cost, stocks: assetStocks, ...asset }]) =>
      quantity === 0n
        ? []
        : [
            {
              assetId,
              ...asset,
              quantity: Number(quantity),
              cost: money(cost),
              averageCost: averageCost(cost, quantity),
              stocks: assetStocks.sort(byLocation),
            },
          ],
    )
    .sort((a, b) => a.name.localeCompare(b.name));
}

function averageCost(cost: Decimal, quantity: bigint): string | null {
  return quantity > 0n ? money(cost.dividedBy(quantity.toString())) : null;
}

function byLocation(a: InventoryStock, b: InventoryStock): number {
  return (a.account ?? "").localeCompare(b.account ?? "") || (a.server ?? "").localeCompare(b.server ?? "");
}

function money(value: Decimal): string {
  return value.toFixed(2);
}
