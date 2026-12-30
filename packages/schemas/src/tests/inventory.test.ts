import { describe, expect, it } from "vitest";

import { inventoryBalanceQuerySchema, inventoryBalanceSchema, inventoryStockSchema } from "../inventory.js";

const pile = {
  accountId: "a1",
  account: "Main",
  serverId: "w1",
  server: "World 301",
  quantity: 1,
  cost: "100.00",
  averageCost: "100.00",
};

describe("inventoryStockSchema", () => {
  it("accepts a named account and a no-account pile", () => {
    expect(inventoryStockSchema.parse(pile).accountId).toBe("a1");
    expect(
      inventoryStockSchema.parse({ ...pile, accountId: null, account: null, serverId: null, server: null }),
    ).toMatchObject({ accountId: null, account: null });
  });
});

describe("inventoryBalanceQuerySchema", () => {
  it("accepts an omitted account and server", () => {
    expect(inventoryBalanceQuerySchema.parse({ assetId: "x" })).toEqual({ assetId: "x" });
  });
});

describe("inventoryBalanceSchema", () => {
  it("requires the stocks of the asset", () => {
    expect(inventoryBalanceSchema.safeParse({ quantity: 0, cost: "0.00", averageCost: null }).success).toBe(false);
    expect(
      inventoryBalanceSchema.parse({ quantity: 0, cost: "0.00", averageCost: null, stocks: [pile] }).stocks,
    ).toEqual([pile]);
  });
});
