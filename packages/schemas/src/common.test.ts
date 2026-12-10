import { describe, expect, it } from "vitest";

import { filtersSchema, isoDateSchema, MAX_FILTER_IDS, moneySchema, paginationQuerySchema } from "./common.js";

describe("moneySchema", () => {
  it.each(["200.00", "0.01", "160"])("accepts %s", (value) => {
    expect(moneySchema.safeParse(value).success).toBe(true);
  });

  it.each(["0", "0.00", "-1", "1.234", "abc", ""])("rejects %j", (value) => {
    expect(moneySchema.safeParse(value).success).toBe(false);
  });

  it("keeps the English message and carries an i18n identifier on a custom issue", () => {
    const zero = moneySchema.safeParse("0");
    const invalid = moneySchema.safeParse("abc");

    expect(zero.success).toBe(false);
    expect(invalid.success).toBe(false);

    if (zero.success || invalid.success) {
      return;
    }

    expect(zero.error.issues[0]).toMatchObject({
      message: "Amount must be greater than zero",
      params: { i18n: "amountGreaterThanZero" },
    });
    expect(invalid.error.issues[0]).toMatchObject({
      message: "Invalid money amount",
      params: { i18n: "invalidMoneyAmount" },
    });
  });
});

describe("isoDateSchema", () => {
  it("accepts a real date", () => {
    expect(isoDateSchema.safeParse("2026-11-30").success).toBe(true);
  });

  it.each(["2026-02-30", "30/11/2026"])("rejects %s", (value) => {
    expect(isoDateSchema.safeParse(value).success).toBe(false);
  });
});

describe("paginationQuerySchema", () => {
  it("applies defaults", () => {
    expect(paginationQuerySchema.parse({})).toEqual({ page: 1, pageSize: 25 });
  });

  it("coerces strings", () => {
    expect(paginationQuerySchema.parse({ page: "2", pageSize: "50" })).toEqual({ page: 2, pageSize: 50 });
  });

  it("rejects pageSize above 100", () => {
    expect(paginationQuerySchema.safeParse({ pageSize: "101" }).success).toBe(false);
  });
});

describe("filtersSchema", () => {
  it("turns the comma form into a list of ids and accepts a single id", () => {
    expect(filtersSchema.parse({ gameId: "g1", accountId: "a1, a2 ,a3" })).toEqual({
      gameId: ["g1"],
      accountId: ["a1", "a2", "a3"],
    });
  });

  it("leaves an absent filter undefined", () => {
    expect(filtersSchema.parse({}).gameId).toBeUndefined();
  });

  it.each(["", ",", " , "])("rejects the empty value %j", (value) => {
    expect(filtersSchema.safeParse({ gameId: value }).success).toBe(false);
  });

  it("rejects more ids than the limit", () => {
    const ids = Array.from({ length: MAX_FILTER_IDS + 1 }, (_, index) => `id${index}`).join(",");

    expect(filtersSchema.safeParse({ assetId: ids }).success).toBe(false);
  });
});
