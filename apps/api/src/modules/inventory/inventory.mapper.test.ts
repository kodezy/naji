import { describe, expect, it } from "vitest";

import { type StockRow, toInventory } from "./inventory.mapper.js";

function pile(overrides: Partial<StockRow> & Pick<StockRow, "assetId" | "quantity">): StockRow {
  return {
    accountId: "a1",
    serverId: "w1",
    cost: "100",
    account: { name: "Main" },
    server: { name: "Antica" },
    game: { name: "Tibia" },
    asset: { name: "Sword", category: { name: "Item", icon: "package" } },
    ...overrides,
  };
}

describe("toInventory", () => {
  it("omits an asset whose piles cancel to zero", () => {
    const rows = toInventory([
      pile({ assetId: "sword", quantity: 2n, cost: "200" }),
      pile({
        assetId: "sword",
        accountId: "a2",
        account: { name: "Alt" },
        quantity: -2n,
        cost: "0",
      }),
      pile({
        assetId: "gold",
        quantity: 5n,
        cost: "50",
        asset: { name: "Gold", category: { name: "Currency", icon: "coins" } },
      }),
    ]);

    expect(rows.map(({ name, quantity }) => `${name}:${quantity}`)).toEqual(["Gold:5"]);
  });
});
