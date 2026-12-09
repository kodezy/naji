import { describe, expect, it } from "vitest";

import { inventoryStockSchema } from "./inventory.js";

const pile = {
  accountId: "a1",
  account: "Main",
  worldId: "w1",
  world: "Antica",
  quantity: 1,
  cost: "100.00",
  averageCost: "100.00",
};

describe("inventoryStockSchema", () => {
  it("accepts a named account and a no-account pile", () => {
    expect(inventoryStockSchema.parse(pile).accountId).toBe("a1");
    expect(
      inventoryStockSchema.parse({ ...pile, accountId: null, account: null, worldId: null, world: null }),
    ).toMatchObject({ accountId: null, account: null });
  });
});
