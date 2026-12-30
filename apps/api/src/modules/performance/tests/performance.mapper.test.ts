import { describe, expect, it } from "vitest";

import { Decimal } from "../../../shared/money/decimal.js";
import { toSeries, toTopAssets, toTopCategories, toTopGames } from "../performance.mapper.js";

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
        ["2", "RuneScape"],
        ["3", "RuneScape"],
        ["4", "Wakfu"],
      ]),
      3,
    );

    expect(rows).toEqual([
      { gameId: "2", name: "RuneScape", value: "6.00" },
      { gameId: "3", name: "RuneScape", value: "6.00" },
      { gameId: "4", name: "Wakfu", value: "6.00" },
    ]);
  });
});

describe("toTopAssets", () => {
  it("ranks by return on cost with the profit beside it, leaving out assets without cost", () => {
    const asset = { gameId: "g1", game: "RuneScape", category: "Item" };
    const rows = toTopAssets(
      [
        { assetId: "gold", total: new Decimal("500.00"), profit: new Decimal("100.00") },
        { assetId: "ring", total: new Decimal("30.00"), profit: new Decimal("10.00") },
        { assetId: "free", total: new Decimal("80.00"), profit: new Decimal("80.00") },
        { assetId: "loss", total: new Decimal("50.00"), profit: new Decimal("-50.00") },
      ],
      new Map(["gold", "ring", "free", "loss"].map((id) => [id, { ...asset, name: id }])),
      "roi",
      5,
    );

    expect(rows.map(({ assetId, value, profit }) => [assetId, value, profit])).toEqual([
      ["ring", "50.00", "10.00"],
      ["gold", "25.00", "100.00"],
      ["loss", "-50.00", "-50.00"],
    ]);
  });
});

describe("toTopCategories", () => {
  const sale = (categoryId: string, name: string, total: string, profit: string) => ({
    categoryId,
    name,
    type: "SELL" as const,
    total: new Decimal(total),
    profit: new Decimal(profit),
  });
  const groups = [
    sale("c-runescape", "Currency", "10.00", "5.00"),
    sale("c-runescape", "Currency", "5.00", "0.00"),
    sale("c-albion", "Currency", "30.00", "10.00"),
    { categoryId: "c-dofus", name: "Currency", type: "BUY" as const, total: new Decimal("1000.00"), profit: null },
    sale("c-item", "Item", "40.00", "20.00"),
  ];

  it("applies the limit after aggregation and keeps distinct IDs from all matching activity", () => {
    expect(toTopCategories(groups, "sales", 1)).toEqual([
      { name: "Currency", value: "45.00", profit: "15.00", categoryIds: ["c-albion", "c-dofus", "c-runescape"] },
    ]);
  });

  it("computes the return from the summed profit and cost of the category", () => {
    expect(toTopCategories(groups, "roi", 5).map(({ name, value }) => [name, value])).toEqual([
      ["Item", "100.00"],
      ["Currency", "50.00"],
    ]);
  });
});
