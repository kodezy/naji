import { describe, expect, it } from "vitest";

import { type StockRow, type TradeDates, toInventory } from "../inventory.mapper.js";

const NOW = new Date("2026-12-18T12:00:00.000Z");

function pile(overrides: Partial<StockRow> & Pick<StockRow, "assetId" | "quantity">): StockRow {
  return {
    accountId: "a1",
    serverId: "w1",
    cost: "100",
    account: { name: "Main" },
    server: { name: "World 301" },
    gameId: "runescape",
    game: { name: "RuneScape" },
    asset: { name: "Sword", category: { name: "Item", icon: "package" } },
    ...overrides,
  };
}

describe("toInventory", () => {
  it("includes zero-cost units in the average and keeps exact aggregate cost", () => {
    const [sword] = toInventory(
      [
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
      ],
      [],
      NOW,
    );

    expect(sword).toMatchObject({ quantity: 5, cost: "10.0000000001", averageCost: "2.00" });
    expect(sword?.stocks).toMatchObject([
      { quantity: 3, cost: "0.00", averageCost: "0.00" },
      { quantity: 2, cost: "10.00", averageCost: "5.00" },
    ]);
  });

  it("rejects a stock quantity or an aggregate outside the safe integer range", () => {
    const maxQuantity = BigInt(Number.MAX_SAFE_INTEGER);

    expect(() => toInventory([pile({ assetId: "sword", quantity: maxQuantity + 1n })], [], NOW)).toThrow(RangeError);
    expect(() =>
      toInventory(
        [pile({ assetId: "sword", quantity: maxQuantity }), pile({ assetId: "sword", accountId: "a2", quantity: 1n })],
        [],
        NOW,
      ),
    ).toThrow(RangeError);
  });
});

describe("toInventory idle days", () => {
  const trade = (overrides: Partial<TradeDates> & Pick<TradeDates, "type" | "first" | "last">): TradeDates => ({
    assetId: "sword",
    ...overrides,
  });
  const idle = (trades: TradeDates[]) =>
    toInventory([pile({ assetId: "sword", quantity: 1n })], trades, NOW)[0]?.idleDays;

  it.each([
    [
      "counts from the last sale, not the purchases around it",
      [
        trade({ type: "BUY", first: new Date("2026-10-01T00:00:00.000Z"), last: new Date("2026-12-10T00:00:00.000Z") }),
        trade({
          type: "SELL",
          first: new Date("2026-11-01T00:00:00.000Z"),
          last: new Date("2026-12-01T00:00:00.000Z"),
        }),
      ],
      17,
    ],
    [
      "counts from the first purchase when the asset never sold",
      [trade({ type: "BUY", first: new Date("2026-11-08T12:00:00.000Z"), last: new Date("2026-12-10T00:00:00.000Z") })],
      40,
    ],
    [
      "counts whole days only",
      [
        trade({
          type: "SELL",
          first: new Date("2026-12-17T13:00:00.000Z"),
          last: new Date("2026-12-17T13:00:00.000Z"),
        }),
      ],
      0,
    ],
    [
      "never goes negative for a sale dated after today",
      [
        trade({
          type: "SELL",
          first: new Date("2026-12-25T00:00:00.000Z"),
          last: new Date("2026-12-25T00:00:00.000Z"),
        }),
      ],
      0,
    ],
    ["is zero without any recorded trade", [], 0],
  ] as const)("%s", (_name, trades, days) => {
    expect(idle([...trades])).toBe(days);
  });
});
