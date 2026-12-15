import { describe, expect, it } from "vitest";

import { Decimal } from "../../shared/money/decimal.js";
import { toProfitByCategory, toSeries } from "./performance.mapper.js";

describe("toSeries percents", () => {
  it("computes margin and roi and leaves them empty when the denominator is not positive", () => {
    const { buckets } = toSeries(
      "day",
      ["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04"],
      [
        {
          occurredOn: new Date("2026-11-01T00:00:00.000Z"),
          type: "BUY",
          total: new Decimal("100.00"),
          profit: new Decimal("0"),
        },
        {
          occurredOn: new Date("2026-11-02T00:00:00.000Z"),
          type: "SELL",
          total: new Decimal("80.00"),
          profit: new Decimal("80.00"),
        },
        {
          occurredOn: new Date("2026-11-03T00:00:00.000Z"),
          type: "SELL",
          total: new Decimal("150.00"),
          profit: new Decimal("50.00"),
        },
        {
          occurredOn: new Date("2026-11-04T00:00:00.000Z"),
          type: "SELL",
          total: new Decimal("40.00"),
          profit: new Decimal("-60.00"),
        },
      ],
      (date) => date,
    );

    expect(buckets[0]).toMatchObject({ margin: null, roi: null });
    expect(buckets[1]).toMatchObject({ margin: "100.00", roi: null });
    expect(buckets[2]).toMatchObject({ margin: "33.33", roi: "50.00" });
    expect(buckets[3]).toMatchObject({ margin: "-150.00", roi: "-60.00" });
  });
});

describe("toProfitByCategory", () => {
  it("sums groups that share a name and keeps every category id", () => {
    const rows = toProfitByCategory([
      { categoryId: "c-tibia", name: "Currency", profit: { toString: () => "10.00" } },
      { categoryId: "c-albion", name: "Currency", profit: { toString: () => "30.00" } },
      { categoryId: "c-item", name: "Item", profit: { toString: () => "100.00" } },
    ]);

    expect(rows).toEqual([
      { name: "Item", profit: "100.00", categoryIds: ["c-item"] },
      { name: "Currency", profit: "40.00", categoryIds: ["c-albion", "c-tibia"] },
    ]);
  });
});
