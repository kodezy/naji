import { describe, expect, it } from "vitest";

import { formatDate, parseIsoDate, periodPresets, toIsoDate } from "./date";

describe("date helpers", () => {
  it("round-trips a calendar day without shifting it", () => {
    expect(toIsoDate(parseIsoDate("2026-11-30"))).toBe("2026-11-30");
  });

  it("formats an ISO day for display", () => {
    expect(formatDate("2026-11-30")).toBe("30 Nov 2026");
  });
});

describe("periodPresets", () => {
  const today = new Date(2026, 11, 4);
  const presets = Object.fromEntries(periodPresets(today).map(({ id, from, to }) => [id, { from, to }]));

  it("computes rolling windows ending today", () => {
    expect(presets.last7).toEqual({ from: "2026-11-28", to: "2026-12-04" });
    expect(presets.last30).toEqual({ from: "2026-11-05", to: "2026-12-04" });
  });

  it("computes calendar windows", () => {
    expect(presets.thisMonth).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(presets.lastMonth).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(presets.ytd).toEqual({ from: "2026-01-01", to: "2026-12-04" });
  });

  it("handles January for last month", () => {
    const january = Object.fromEntries(
      periodPresets(new Date(2026, 0, 15)).map(({ id, from, to }) => [id, { from, to }]),
    );

    expect(january.lastMonth).toEqual({ from: "2025-12-01", to: "2025-12-31" });
  });
});
