import { describe, expect, it } from "vitest";

import {
  performanceQuerySchema,
  seriesQuerySchema,
  seriesSchema,
  topAssetsQuerySchema,
  topCategoriesQuerySchema,
  topCustomersQuerySchema,
  topGamesQuerySchema,
} from "./performance.js";

const period = { from: "2026-11-01", to: "2026-11-30" };

describe("performance queries", () => {
  it("requires both dates", () => {
    expect(performanceQuerySchema.safeParse({ from: "2026-11-01" }).success).toBe(false);
    expect(performanceQuerySchema.safeParse(period).success).toBe(true);
  });

  it("rejects an inverted or oversized period", () => {
    expect(performanceQuerySchema.safeParse({ from: "2026-11-30", to: "2026-11-01" }).success).toBe(false);
    expect(performanceQuerySchema.safeParse({ from: "2000-01-01", to: "2026-11-01" }).success).toBe(false);
  });

  it("accepts a single day", () => {
    expect(performanceQuerySchema.safeParse({ from: "2026-11-01", to: "2026-11-01" }).success).toBe(true);
  });

  it.for([
    { name: "customers", schema: topCustomersQuerySchema },
    { name: "assets", schema: topAssetsQuerySchema },
    { name: "games", schema: topGamesQuerySchema },
    { name: "categories", schema: topCategoriesQuerySchema },
  ])("validates ranking query for $name", ({ schema }) => {
    expect(schema.parse(period)).toMatchObject({ metric: "profit", limit: 5 });
    expect(schema.safeParse({ from: period.from }).success).toBe(false);
    expect(schema.safeParse({ ...period, limit: "0" }).success).toBe(false);
    expect(schema.safeParse({ ...period, limit: "21" }).success).toBe(false);
    expect(schema.safeParse({ ...period, limit: "1.5" }).success).toBe(false);
    expect(schema.safeParse({ ...period, limit: "20", metric: "volume" }).success).toBe(true);
    expect(schema.safeParse({ ...period, metric: "count" }).success).toBe(false);
  });

  it("accepts an optional granularity", () => {
    expect(seriesQuerySchema.parse(period).granularity).toBeUndefined();
    expect(seriesQuerySchema.parse({ ...period, granularity: "week" }).granularity).toBe("week");
    expect(seriesQuerySchema.parse({ ...period, granularity: "hour" }).granularity).toBe("hour");
    expect(seriesQuerySchema.safeParse({ ...period, granularity: "year" }).success).toBe(false);
  });
});

describe("performance series", () => {
  it.each([
    ["hour", "2026-11-01T13:00", true],
    ["hour", "2026-11-01T13:30", false],
    ["hour", "2026-11-01", false],
    ["day", "2026-11-01", true],
    ["day", "2026-11-01T13:00", false],
  ] as const)("validates %s bucket starting at %s", (granularity, start, valid) => {
    const bucket = {
      start,
      purchases: "0.00",
      sales: "0.00",
      profit: "0.00",
      cumulativeProfit: "0.00",
      margin: null,
      roi: null,
    };

    expect(seriesSchema.safeParse({ granularity, buckets: [bucket] }).success).toBe(valid);
  });
});
