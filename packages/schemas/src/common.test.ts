import { describe, expect, it } from "vitest";

import { isoDateSchema, moneySchema, paginationQuerySchema } from "./common.js";

describe("moneySchema", () => {
  it.each(["200.00", "0.01", "160"])("accepts %s", (value) => {
    expect(moneySchema.safeParse(value).success).toBe(true);
  });

  it.each(["0", "0.00", "-1", "1.234", "abc", ""])("rejects %j", (value) => {
    expect(moneySchema.safeParse(value).success).toBe(false);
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
