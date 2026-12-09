import { describe, expect, it } from "vitest";

import { createTransactionSchema, insufficientBalanceDetailsSchema, updateTransactionSchema } from "./transactions.js";

const base = {
  gameId: "g",
  accountId: "a",
  worldId: "w",
  type: "BUY",
  quantity: 2,
  total: "200.00",
  occurredOn: "2026-11-30",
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
});

describe("insufficientBalanceDetailsSchema", () => {
  it("accepts the API error details", () => {
    expect(
      insufficientBalanceDetailsSchema.parse({
        transactionId: "t9",
        occurredOn: "2026-11-05",
        available: 2,
        requested: 4,
      }),
    ).toEqual({
      transactionId: "t9",
      occurredOn: "2026-11-05",
      available: 2,
      requested: 4,
    });
  });

  it("refuses a date that is not YYYY-MM-DD", () => {
    expect(
      insufficientBalanceDetailsSchema.safeParse({
        transactionId: "t9",
        occurredOn: "5 Nov 2026",
        available: 2,
        requested: 4,
      }).success,
    ).toBe(false);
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
