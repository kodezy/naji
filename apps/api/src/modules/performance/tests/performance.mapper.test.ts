import { describe, expect, it } from "vitest";

import { Decimal } from "../../../shared/money/decimal.js";
import { toSeries, toTopCategories, toTopGames } from "../performance.mapper.js";

describe("toSeries percents", () => {
  it("accumulates margin and roi from the first asset sale and leaves them empty while the denominator is not positive", () => {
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
    );

    expect(buckets[0]).toMatchObject({ margin: null, roi: null });
    expect(buckets[1]).toMatchObject({ margin: "100.00", roi: null });
    expect(buckets[2]).toMatchObject({ margin: "56.52", roi: "130.00" });
    expect(buckets[3]).toMatchObject({ margin: "25.93", roi: "35.00" });
  });

  it("carries margin and roi through days without sales and keeps services out", () => {
    const { buckets } = toSeries(
      "day",
      ["2026-11-01", "2026-11-02", "2026-11-03"],
      [
        {
          occurredOn: new Date("2026-11-01T00:00:00.000Z"),
          type: "SELL",
          total: new Decimal("150.00"),
          profit: new Decimal("50.00"),
        },
        {
          occurredOn: new Date("2026-11-03T00:00:00.000Z"),
          type: "SERVICE",
          total: new Decimal("90.00"),
          profit: new Decimal("90.00"),
        },
      ],
    );

    expect(buckets[0]).toMatchObject({ margin: "33.33", roi: "50.00" });
    expect(buckets[1]).toMatchObject({ margin: "33.33", roi: "50.00" });
    expect(buckets[2]).toMatchObject({ margin: "33.33", roi: "50.00" });
  });
});

describe("toTopGames", () => {
  it("orders by the exact amount before rounding and breaks ties by name and id", () => {
    const rows = toTopGames(
      [
        { gameId: "1", value: new Decimal("6.001") },
        { gameId: "4", value: new Decimal("6.002") },
        { gameId: "3", value: new Decimal("6.002") },
        { gameId: "2", value: new Decimal("6.002") },
      ],
      new Map([
        ["1", "Aion"],
        ["2", "Tibia"],
        ["3", "Tibia"],
        ["4", "Wakfu"],
      ]),
      3,
    );

    expect(rows).toEqual([
      { gameId: "2", name: "Tibia", value: "6.00" },
      { gameId: "3", name: "Tibia", value: "6.00" },
      { gameId: "4", name: "Wakfu", value: "6.00" },
    ]);
  });
});

describe("toTopCategories", () => {
  it("applies the limit after aggregation and keeps distinct IDs from all matching activity", () => {
    const rows = toTopCategories(
      [
        { categoryId: "c-tibia", name: "Currency", type: "SELL", value: new Decimal("10.00") },
        { categoryId: "c-tibia", name: "Currency", type: "SELL", value: new Decimal("5.00") },
        { categoryId: "c-albion", name: "Currency", type: "SELL", value: new Decimal("30.00") },
        { categoryId: "c-dofus", name: "Currency", type: "BUY", value: new Decimal("1000.00") },
        { categoryId: "c-item", name: "Item", type: "SELL", value: new Decimal("40.00") },
      ],
      1,
    );

    expect(rows).toEqual([{ name: "Currency", value: "45.00", categoryIds: ["c-albion", "c-dofus", "c-tibia"] }]);
  });
});
