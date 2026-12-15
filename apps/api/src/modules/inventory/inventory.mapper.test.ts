import { describe, expect, it } from "vitest";

import { type StockRow, toInventory } from "./inventory.mapper.js";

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
  it.each([
    { balance: -1n, quantity: 1, cost: "10.0000000001", averageCost: "5.00" },
    { balance: -2n, quantity: 0, cost: "10.0000000001", averageCost: "5.00" },
    { balance: -3n, quantity: -1, cost: "10.0000000001", averageCost: "5.00" },
  ])("keeps a position with net quantity $quantity", ({ balance, quantity, cost, averageCost }) => {
    const [asset] = toInventory([
      pile({ assetId: "sword", quantity: 2n, cost }),
      pile({ assetId: "sword", accountId: "a2", account: { name: "Alt" }, quantity: balance, cost: "0" }),
    ]);

    expect(asset).toMatchObject({ assetId: "sword", quantity, cost, averageCost });
    expect(asset?.stocks).toMatchObject([
      { quantity: Number(balance), cost: "0.00", averageCost: null },
      { quantity: 2, cost: "10.00", averageCost: "5.00" },
    ]);
  });

  it("uses zero-cost positive units and leaves an entirely negative asset without an average", () => {
    const [sword, otherSword] = toInventory([
      pile({ assetId: "sword", quantity: 2n, cost: "10" }),
      pile({
        assetId: "sword",
        accountId: null,
        account: null,
        serverId: null,
        server: null,
        quantity: 3n,
        cost: "0",
      }),
      pile({ assetId: "other-sword", gameId: "ragnarok", game: { name: "Ragnarok" }, quantity: -3n, cost: "0" }),
    ]);

    expect(sword).toMatchObject({ name: "Sword", gameId: "tibia", game: "Tibia", quantity: 5, averageCost: "2.00" });
    expect(otherSword).toMatchObject({
      name: "Sword",
      gameId: "ragnarok",
      game: "Ragnarok",
      quantity: -3,
      cost: "0.0000000000",
      averageCost: null,
    });
  });

  it("rejects a stock quantity or an aggregate outside the safe integer range", () => {
    const maxQuantity = BigInt(Number.MAX_SAFE_INTEGER);

    expect(() => toInventory([pile({ assetId: "sword", quantity: -maxQuantity - 1n })])).toThrow(RangeError);
    expect(() =>
      toInventory([
        pile({ assetId: "sword", quantity: maxQuantity }),
        pile({ assetId: "sword", accountId: "a2", quantity: 1n }),
      ]),
    ).toThrow(RangeError);
  });
});
