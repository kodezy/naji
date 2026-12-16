import { describe, expect, it } from "vitest";

import { type StockRow, toInventory } from "../inventory.mapper.js";

function pile(overrides: Partial<StockRow> & Pick<StockRow, "assetId" | "quantity">): StockRow {
  return {
    accountId: "a1",
    serverId: "w1",
    cost: "100",
    account: { name: "Main" },
    server: { name: "Antica" },
    gameId: "tibia",
    game: { name: "Tibia" },
    asset: { name: "Sword", category: { name: "Item", icon: "package" } },
    ...overrides,
  };
}

describe("toInventory", () => {
  it("includes zero-cost units in the average and keeps exact aggregate cost", () => {
    const [sword] = toInventory([
      pile({ assetId: "sword", quantity: 2n, cost: "10.0000000001" }),
      pile({
        assetId: "sword",
        accountId: null,
        account: null,
        serverId: null,
        server: null,
        quantity: 3n,
        cost: "0",
      }),
    ]);

    expect(sword).toMatchObject({ quantity: 5, cost: "10.0000000001", averageCost: "2.00" });
    expect(sword?.stocks).toMatchObject([
      { quantity: 3, cost: "0.00", averageCost: "0.00" },
      { quantity: 2, cost: "10.00", averageCost: "5.00" },
    ]);
  });

  it("rejects a stock quantity or an aggregate outside the safe integer range", () => {
    const maxQuantity = BigInt(Number.MAX_SAFE_INTEGER);

    expect(() => toInventory([pile({ assetId: "sword", quantity: maxQuantity + 1n })])).toThrow(RangeError);
    expect(() =>
      toInventory([
        pile({ assetId: "sword", quantity: maxQuantity }),
        pile({ assetId: "sword", accountId: "a2", quantity: 1n }),
      ]),
    ).toThrow(RangeError);
  });
});
