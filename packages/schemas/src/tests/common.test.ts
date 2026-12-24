import { describe, expect, it } from "vitest";

import {
  bulkIdsQuerySchema,
  filtersSchema,
  isoDateSchema,
  isoDateTimeSchema,
  MAX_BULK_IDS,
  MAX_FILTER_IDS,
  moneySchema,
  nameSchema,
  paginationQuerySchema,
  searchSchema,
} from "../common.js";

describe("moneySchema", () => {
  it.each(["200.00", "0.01", "160", "999999999999.99"])("accepts %s", (value) => {
    expect(moneySchema.safeParse(value).success).toBe(true);
  });

  it.each(["0", "0.00", "-1", "1.234", "abc", "", "1000000000000.00"])("rejects %j", (value) => {
    expect(moneySchema.safeParse(value).success).toBe(false);
  });
});

describe("isoDateSchema", () => {
  it("accepts a real date", () => {
    expect(isoDateSchema.safeParse("2026-11-30").success).toBe(true);
  });

  it.each(["2026-02-30", "30/11/2026", "0000-01-01"])("rejects %s", (value) => {
    expect(isoDateSchema.safeParse(value).success).toBe(false);
  });
});

describe("isoDateTimeSchema", () => {
  it("accepts the first year and rejects year zero", () => {
    expect(isoDateTimeSchema.safeParse("0001-01-01T00:00").success).toBe(true);
    expect(isoDateTimeSchema.safeParse("0000-01-01T00:00").success).toBe(false);
  });
});

describe("text", () => {
  it.each([nameSchema, searchSchema])("rejects a null character", (schema) => {
    expect(schema.safeParse("Ana").success).toBe(true);
    expect(schema.safeParse("A\u0000na").success).toBe(false);
  });
});

describe("bulkIdsQuerySchema", () => {
  const ids = (length: number) => Array.from({ length }, (_, index) => `id${index}`).join(",");

  it("splits the comma form", () => {
    expect(bulkIdsQuerySchema.parse({ ids: "a,b" })).toEqual({ ids: ["a", "b"] });
  });

  it.each(["", "a,,b", "a,a", ids(MAX_BULK_IDS + 1)])("rejects %j", (value) => {
    expect(bulkIdsQuerySchema.safeParse({ ids: value }).success).toBe(false);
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
