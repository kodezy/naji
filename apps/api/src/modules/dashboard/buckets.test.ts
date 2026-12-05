import { describe, expect, it } from "vitest";

import { bucketStart, bucketsFor } from "./buckets.js";
import { previousPeriod } from "./period.js";

describe("bucketsFor", () => {
  it("uses one bucket per day up to 31 days", () => {
    const { granularity, starts } = bucketsFor("2026-11-01", "2026-11-30");

    expect(granularity).toBe("day");
    expect(starts).toHaveLength(30);
    expect(starts[0]).toBe("2026-11-01");
    expect(starts.at(-1)).toBe("2026-11-30");
  });

  it("uses weeks starting on Monday up to 26 weeks", () => {
    const { granularity, starts } = bucketsFor("2026-09-01", "2026-11-30");

    expect(granularity).toBe("week");
    expect(starts[0]).toBe("2026-08-31");
    expect(starts.at(-1)).toBe("2026-11-30");

    for (const start of starts) {
      expect(new Date(`${start}T00:00:00Z`).getUTCDay()).toBe(1);
    }
  });

  it("uses months beyond 26 weeks", () => {
    const { granularity, starts } = bucketsFor("2026-01-01", "2026-12-31");

    expect(granularity).toBe("month");
    expect(starts).toHaveLength(12);
    expect(starts[11]).toBe("2026-12-01");
  });

  it("switches to weeks at 32 days and keeps days at 31", () => {
    expect(bucketsFor("2026-10-01", "2026-10-31").granularity).toBe("day");
    expect(bucketsFor("2026-10-01", "2026-11-01").granularity).toBe("week");
  });

  it("honors an explicit granularity", () => {
    const { granularity, starts } = bucketsFor("2026-11-01", "2026-11-30", "month");

    expect(granularity).toBe("month");
    expect(starts).toEqual(["2026-11-01"]);
  });

  it("covers a single day", () => {
    expect(bucketsFor("2026-11-15", "2026-11-15").starts).toEqual(["2026-11-15"]);
  });

  it("crosses a year boundary", () => {
    expect(bucketsFor("2026-11-15", "2027-02-10", "month").starts).toEqual([
      "2026-11-01",
      "2026-12-01",
      "2027-01-01",
      "2027-02-01",
    ]);
  });

  it("gives the same buckets under America/Sao_Paulo and UTC", () => {
    const original = process.env.TZ;
    const results: string[][] = [];

    for (const zone of ["America/Sao_Paulo", "UTC", "Pacific/Auckland"]) {
      process.env.TZ = zone;
      results.push(bucketsFor("2026-03-01", "2026-12-31").starts, [bucketStart("2026-11-01", "week")]);
    }

    process.env.TZ = original;

    expect(results[0]).toEqual(results[2]);
    expect(results[0]).toEqual(results[4]);
    expect(results[1]).toEqual(results[3]);
  });
});

describe("previousPeriod", () => {
  it("returns the window of equal length right before", () => {
    expect(previousPeriod("2026-11-01", "2026-11-30")).toEqual({ from: "2026-10-02", to: "2026-10-31" });
  });

  it("handles a single day", () => {
    expect(previousPeriod("2026-03-01", "2026-03-01")).toEqual({ from: "2026-02-28", to: "2026-02-28" });
  });
});
