import { describe, expect, it } from "vitest";

import { dashboardQuerySchema, seriesQuerySchema, topAssetsQuerySchema, topCustomersQuerySchema } from "./dashboard.js";

const period = { from: "2026-11-01", to: "2026-11-30" };

describe("dashboard queries", () => {
  it("requires both dates", () => {
    expect(dashboardQuerySchema.safeParse({ from: "2026-11-01" }).success).toBe(false);
    expect(dashboardQuerySchema.safeParse(period).success).toBe(true);
  });

  it("rejects an inverted or oversized period", () => {
    expect(dashboardQuerySchema.safeParse({ from: "2026-11-30", to: "2026-11-01" }).success).toBe(false);
    expect(dashboardQuerySchema.safeParse({ from: "2000-01-01", to: "2026-11-01" }).success).toBe(false);
  });

  it("accepts a single day", () => {
    expect(dashboardQuerySchema.safeParse({ from: "2026-11-01", to: "2026-11-01" }).success).toBe(true);
  });

  it("defaults the ranking to profit and five rows", () => {
    expect(topCustomersQuerySchema.parse(period)).toMatchObject({ metric: "profit", limit: 5 });
    expect(topAssetsQuerySchema.parse(period)).toMatchObject({ metric: "profit", limit: 5 });
  });

  it("bounds the limit and the metric", () => {
    expect(topCustomersQuerySchema.safeParse({ ...period, limit: "0" }).success).toBe(false);
    expect(topCustomersQuerySchema.safeParse({ ...period, limit: "21" }).success).toBe(false);
    expect(topCustomersQuerySchema.safeParse({ ...period, limit: "20", metric: "volume" }).success).toBe(true);
    expect(topCustomersQuerySchema.safeParse({ ...period, metric: "count" }).success).toBe(false);
    expect(topAssetsQuerySchema.safeParse({ ...period, limit: "0" }).success).toBe(false);
    expect(topAssetsQuerySchema.safeParse({ ...period, limit: "21" }).success).toBe(false);
    expect(topAssetsQuerySchema.safeParse({ ...period, limit: "20", metric: "volume" }).success).toBe(true);
    expect(topAssetsQuerySchema.safeParse({ ...period, metric: "count" }).success).toBe(false);
  });

  it("accepts an optional granularity", () => {
    expect(seriesQuerySchema.parse(period).granularity).toBeUndefined();
    expect(seriesQuerySchema.parse({ ...period, granularity: "week" }).granularity).toBe("week");
    expect(seriesQuerySchema.safeParse({ ...period, granularity: "year" }).success).toBe(false);
  });
});
