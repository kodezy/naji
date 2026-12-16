import { describe, expect, it } from "vitest";

import {
  balanceQuerySchema,
  balanceSchema,
  createTransactionSchema,
  suggestionSchema,
  transactionListQuerySchema,
  transactionLocationQuerySchema,
  transactionSchema,
  updateTransactionSchema,
} from "./transactions.js";

const base = {
  gameId: "g",
  accountId: "a",
  serverId: "w",
  type: "BUY",
  quantity: 2,
  total: "200.00",
  occurredOn: "2026-11-30T00:00",
} as const;

describe("createTransactionSchema", () => {
  it("accepts an existing asset", () => {
    expect(createTransactionSchema.safeParse({ ...base, assetId: "x" }).success).toBe(true);
  });

  it("accepts a new asset on a buy and a new customer", () => {
    const input = { ...base, newAsset: { name: " Sword ", categoryId: "c" }, newCustomer: { name: "Ana" } };

    expect(createTransactionSchema.parse(input).newAsset?.name).toBe("Sword");
  });

  it("requires exactly one of assetId and newAsset", () => {
    expect(createTransactionSchema.safeParse(base).success).toBe(false);
    expect(
      createTransactionSchema.safeParse({ ...base, assetId: "x", newAsset: { name: "S", categoryId: "c" } }).success,
    ).toBe(false);
  });

  it("refuses a new asset on a sell", () => {
    const input = { ...base, type: "SELL", newAsset: { name: "S", categoryId: "c" } };

    expect(createTransactionSchema.safeParse(input).success).toBe(false);
  });

  it("refuses both customerId and newCustomer", () => {
    const input = { ...base, assetId: "x", customerId: "c", newCustomer: { name: "Ana" } };

    expect(createTransactionSchema.safeParse(input).success).toBe(false);
  });

  it.each([0, 1.5, -1, Number.MAX_SAFE_INTEGER + 1])("refuses quantity %s", (quantity) => {
    expect(createTransactionSchema.safeParse({ ...base, assetId: "x", quantity }).success).toBe(false);
  });

  it("refuses a non-positive total", () => {
    expect(createTransactionSchema.safeParse({ ...base, assetId: "x", total: "0.00" }).success).toBe(false);
  });

  it("accepts an omitted account and server", () => {
    expect(
      createTransactionSchema.safeParse({
        gameId: "g",
        type: "BUY",
        quantity: 2,
        total: "200.00",
        occurredOn: "2026-11-30T00:00",
        assetId: "x",
      }).success,
    ).toBe(true);
  });
});

describe("transactionSchema", () => {
  it("accepts a null account", () => {
    expect(
      transactionSchema.safeParse({
        id: "t",
        type: "BUY",
        gameId: "g",
        accountId: null,
        assetId: "x",
        serverId: null,
        customerId: null,
        quantity: 1,
        total: "10.00",
        unitPrice: "10.00",
        occurredOn: "2026-11-30T00:00",
        description: null,
        costOfSale: null,
        profit: null,
        createdAt: "2026-12-01T10:00:00.000Z",
        asset: { id: "x", name: "Sword" },
        account: null,
        server: null,
        customer: null,
        media: [],
      }).success,
    ).toBe(true);
  });

  it("requires media and caps it at three", () => {
    const sample = {
      id: "t",
      type: "BUY",
      gameId: "g",
      accountId: null,
      assetId: "x",
      serverId: null,
      customerId: null,
      quantity: 1,
      total: "10.00",
      unitPrice: "10.00",
      occurredOn: "2026-11-30T00:00",
      description: null,
      costOfSale: null,
      profit: null,
      createdAt: "2026-12-01T10:00:00.000Z",
      asset: { id: "x", name: "Sword" },
      account: null,
      server: null,
      customer: null,
    };

    expect(transactionSchema.safeParse(sample).success).toBe(false);
    expect(
      transactionSchema.safeParse({
        ...sample,
        media: [
          { id: "1", url: "/a" },
          { id: "2", url: "/b" },
          { id: "3", url: "/c" },
          { id: "4", url: "/d" },
        ],
      }).success,
    ).toBe(false);
  });
});

describe("suggestionSchema", () => {
  it("accepts a null accountId", () => {
    expect(suggestionSchema.parse({ gameId: "g", accountId: null, serverId: "w" })).toEqual({
      gameId: "g",
      accountId: null,
      serverId: "w",
    });
  });
});

describe("balanceQuerySchema", () => {
  it("accepts an omitted account and server", () => {
    expect(balanceQuerySchema.parse({ assetId: "x" })).toEqual({ assetId: "x" });
  });
});

describe("balanceSchema", () => {
  it("requires holdings for every pile of the asset", () => {
    expect(balanceSchema.safeParse({ quantity: 0, cost: "0.00", averageCost: null }).success).toBe(false);
    expect(
      balanceSchema.parse({
        quantity: 0,
        cost: "0.00",
        averageCost: null,
        holdings: [{ accountId: "a", accountName: "Main", serverId: null, serverName: null, quantity: 1 }],
      }).holdings,
    ).toEqual([{ accountId: "a", accountName: "Main", serverId: null, serverName: null, quantity: 1 }]);
  });
});

describe("updateTransactionSchema", () => {
  it("requires assetId and rejects inline creation", () => {
    expect(updateTransactionSchema.safeParse(base).success).toBe(false);
    expect(updateTransactionSchema.safeParse({ ...base, assetId: "x", newCustomer: { name: "Ana" } }).success).toBe(
      false,
    );
    expect(updateTransactionSchema.safeParse({ ...base, assetId: "x" }).success).toBe(true);
  });
});

describe("transactionListQuerySchema", () => {
  it("defaults to the newest first order", () => {
    expect(transactionListQuerySchema.parse({})).toMatchObject({ sort: "occurredOn", order: "desc" });
  });

  it("accepts every sortable column in both directions", () => {
    for (const sort of [
      "occurredOn",
      "type",
      "asset",
      "game",
      "account",
      "server",
      "customer",
      "quantity",
      "unitPrice",
      "total",
      "profit",
    ]) {
      for (const order of ["asc", "desc"]) {
        expect(transactionListQuerySchema.parse({ sort, order })).toMatchObject({ sort, order });
        expect(transactionLocationQuerySchema.parse({ sort, order })).toMatchObject({ sort, order });
      }
    }
  });

  it("rejects an unknown sort and an unknown order", () => {
    expect(transactionListQuerySchema.safeParse({ sort: "unknown" }).success).toBe(false);
    expect(transactionListQuerySchema.safeParse({ order: "up" }).success).toBe(false);
  });
});
