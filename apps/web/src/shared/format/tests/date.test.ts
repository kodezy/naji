import { describe, expect, it } from "vitest";

import { formatDate, formatDateTime, parseIsoDate, periodPresets, toIsoDate, toIsoDateTime } from "../date";

describe("date helpers", () => {
  it("round-trips a calendar day without shifting it", () => {
    expect(toIsoDate(parseIsoDate("2026-11-30"))).toBe("2026-11-30");
  });

  it.each([
    ["pt-BR", "2026-12-09", "09/12/2026"],
    ["en-US", "2026-12-09", "12/09/2026"],
    ["pt-BR", "2026-11-30", "30/11/2026"],
    ["en-US", "2026-11-30", "11/30/2026"],
  ] as const)("%s formats %s", (locale, value, expected) => {
    expect(formatDate(value, locale)).toBe(expected);
  });

  it.each([
    ["pt-BR", "2026-12-09T18:24", "09/12/2026 18:24"],
    ["en-US", "2026-12-09T18:24", "12/09/2026 6:24 PM"],
    ["pt-BR", "2026-11-30T14:05", "30/11/2026 14:05"],
    ["en-US", "2026-11-30T14:05", "11/30/2026 2:05 PM"],
    ["en-US", "2026-11-30T00:00", "11/30/2026 12:00 AM"],
  ] as const)("%s formats %s", (locale, value, expected) => {
    expect(formatDateTime(value, locale)).toBe(expected);
  });

  it("keeps the local clock in a timestamp", () => {
    expect(toIsoDateTime(new Date(2026, 10, 30, 14, 5))).toBe("2026-11-30T14:05");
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
