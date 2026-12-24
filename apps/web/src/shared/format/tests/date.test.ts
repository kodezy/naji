import { describe, expect, it } from "vitest";

import {
  formatDate,
  formatDateTime,
  formatShortPeriod,
  parseIsoDate,
  periodPresets,
  previousPeriod,
  toIsoDate,
  toIsoDateTime,
} from "../date";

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

describe("previousPeriod", () => {
  const today = new Date(2026, 11, 24, 15, 30);

  it.each([
    ["the month in progress, up to the same day", "2026-12-01", "2026-12-31", "2026-11-01", "2026-11-24"],
    ["a finished month, against the whole month before", "2026-11-01", "2026-11-30", "2026-10-01", "2026-10-31"],
    ["other ranges, against the same number of days before", "2026-12-18", "2026-12-24", "2026-12-11", "2026-12-17"],
    ["a range that ends ahead, by the days elapsed", "2026-12-20", "2027-01-10", "2026-12-15", "2026-12-19"],
  ])("compares %s", (_, from, to, previousFrom, previousTo) => {
    expect(previousPeriod({ from, to }, today)).toEqual({ from: previousFrom, to: previousTo });
  });

  it("stops at the end of a shorter previous month", () => {
    expect(previousPeriod({ from: "2026-03-01", to: "2026-03-31" }, new Date(2026, 2, 30))).toEqual({
      from: "2026-02-01",
      to: "2026-02-28",
    });
  });

  it("has nothing to compare for a period that has not started", () => {
    expect(previousPeriod({ from: "2026-12-25", to: "2026-12-31" }, today)).toBeNull();
  });
});

describe("formatShortPeriod", () => {
  it.each([
    ["2026-11-01", "2026-11-24", false, "1–24 nov", "Nov 1–24"],
    ["2026-10-28", "2026-11-03", false, "28 out – 3 nov", "Oct 28 – Nov 3"],
    ["2026-12-23", "2026-12-23", false, "23 dez", "Dec 23"],
    ["2025-12-28", "2026-01-03", true, "28 dez 2025 – 3 jan 2026", "Dec 28, 2025 – Jan 3, 2026"],
  ])("formats %s to %s", (from, to, withYear, portuguese, english) => {
    expect(formatShortPeriod({ from, to }, "pt-BR", withYear)).toBe(portuguese);
    expect(formatShortPeriod({ from, to }, "en-US", withYear)).toBe(english);
  });
});
