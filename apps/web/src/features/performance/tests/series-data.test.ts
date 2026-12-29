import type { Bucket } from "@naji/schemas";
import { describe, expect, it } from "vitest";

import { endLabelsFit, type SeriesPoint, toPoints } from "../utils/series-data";

const bucket = (start: string): Bucket => ({
  start,
  purchases: "10.00",
  sales: "5.00",
  serviceSales: "0.00",
  profit: "1.00",
  cumulativeProfit: "1.00",
  margin: "20.00",
  roi: "25.00",
});

const point = (purchases: number, sales: number): SeriesPoint => ({
  start: "2026-12-09",
  purchases,
  sales,
  serviceSales: 0,
  profit: 0,
  assetProfit: 0,
  cumulativeProfit: 0,
  margin: null,
  roi: null,
});

describe("toPoints", () => {
  it("cuts the series at today", () => {
    const points = toPoints([bucket("2026-12-08"), bucket("2026-12-09"), bucket("2026-12-10")], "2026-12-09");

    expect(points.map((item) => item.start)).toEqual(["2026-12-08", "2026-12-09"]);
  });

  it("keeps hourly buckets throughout today and excludes tomorrow", () => {
    const points = toPoints(
      [bucket("2026-12-09T00:00"), bucket("2026-12-09T23:00"), bucket("2026-12-10T00:00")],
      "2026-12-09",
    );

    expect(points.map((item) => item.start)).toEqual(["2026-12-09T00:00", "2026-12-09T23:00"]);
  });

  it("keeps a past period whole", () => {
    expect(toPoints([bucket("2026-11-01"), bucket("2026-11-30")], "2026-12-09")).toHaveLength(2);
  });

  it("keeps a week that started before today", () => {
    expect(toPoints([bucket("2026-12-07")], "2026-12-09")).toHaveLength(1);
  });
});

describe("endLabelsFit", () => {
  it.each([
    [[point(1000, 100)], true],
    [[point(1000, 990)], false],
    [[point(1000, 1000)], false],
    [[point(0, 0)], true],
    [[], true],
  ])("decides for %j", (points, expected) => {
    expect(endLabelsFit(points)).toBe(expected);
  });
});
