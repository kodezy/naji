import { describe, expect, it } from "vitest";

import { Decimal } from "../../../shared/money/decimal.js";
import { type LedgerEntry, replay } from "./replay.js";

const ZERO = { quantity: 0n, cost: new Decimal(0) };

function buy(id: string, quantity: bigint, total: string): LedgerEntry {
  return { id, type: "BUY", quantity, total: new Decimal(total) };
}

function sell(id: string, quantity: bigint, total: string): LedgerEntry {
  return { id, type: "SELL", quantity, total: new Decimal(total) };
}

function seeded(seed: number): () => number {
  let state = seed;

  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;

    return state / 4294967296;
  };
}

describe("replay", () => {
  it("computes the PRD scenario", () => {
    const { entries, final } = replay(ZERO, [buy("a", 2n, "200"), buy("b", 1n, "160"), sell("c", 1n, "180")]);
    const sale = entries[2];

    expect(sale?.costOfSale?.toFixed(10)).toBe("120.0000000000");
    expect(sale?.profit?.toFixed(10)).toBe("60.0000000000");
    expect(final.quantity).toBe(2n);
    expect(final.cost.toFixed(2)).toBe("240.00");
  });

  it("empties a stock exactly", () => {
    const { entries, final } = replay(ZERO, [
      buy("a", 3n, "100"),
      sell("b", 1n, "50"),
      sell("c", 1n, "50"),
      sell("d", 1n, "50"),
    ]);
    const costs = entries.flatMap(({ costOfSale }) => (costOfSale ? [costOfSale] : []));

    expect(final.quantity).toBe(0n);
    expect(final.cost.isZero()).toBe(true);
    expect(costs.reduce((sum, cost) => sum.plus(cost), new Decimal(0)).toFixed(10)).toBe("100.0000000000");
  });

  it("does not drift over many partial sales", () => {
    const random = seeded(42);
    const input: LedgerEntry[] = [];
    let held = 0n;
    let bought = new Decimal(0);

    for (let index = 0; index < 1000; index++) {
      if (index % 2 === 0 || held === 0n) {
        const quantity = BigInt(1 + Math.floor(random() * 50));
        const total = (1 + Math.floor(random() * 100000)) / 100;

        input.push(buy(`b${index}`, quantity, total.toFixed(2)));
        held += quantity;
        bought = bought.plus(total.toFixed(2));
      } else {
        const quantity = BigInt(1 + Math.floor(random() * Number(held)));
        const total = (1 + Math.floor(random() * 100000)) / 100;

        input.push(sell(`s${index}`, quantity, total.toFixed(2)));
        held -= quantity;
      }
    }

    const { entries, final } = replay(ZERO, input);
    const costOfSales = entries.reduce((sum, { costOfSale }) => sum.plus(costOfSale ?? 0), new Decimal(0));

    expect(final.quantity).toBe(held);
    expect(final.cost.equals(bought.minus(costOfSales))).toBe(true);
    expect(final.cost.isNegative()).toBe(false);
  });

  it("sells with nothing on hand and keeps a later purchase on the units that remain", () => {
    const { entries, final } = replay(ZERO, [sell("a", 4n, "80"), buy("b", 10n, "100")]);

    expect(entries[0]?.costOfSale?.toFixed(2)).toBe("0.00");
    expect(entries[0]?.profit?.toFixed(2)).toBe("80.00");
    expect(entries[0]?.balanceQuantity).toBe(-4n);
    expect(final.quantity).toBe(6n);
    expect(final.cost.toFixed(2)).toBe("60.00");
  });

  it("charges only the units on hand when a sale runs past them", () => {
    const { entries, final } = replay(ZERO, [buy("a", 2n, "100"), sell("b", 5n, "250")]);

    expect(entries[1]?.costOfSale?.toFixed(2)).toBe("100.00");
    expect(entries[1]?.profit?.toFixed(2)).toBe("150.00");
    expect(final.quantity).toBe(-3n);
    expect(final.cost.isZero()).toBe(true);
  });

  it("drops the cost when a purchase only fills a short", () => {
    const { final } = replay(ZERO, [sell("a", 4n, "80"), buy("b", 4n, "40")]);

    expect(final.quantity).toBe(0n);
    expect(final.cost.isZero()).toBe(true);
  });

  it("replays from a non-zero start", () => {
    const { entries } = replay({ quantity: 2n, cost: new Decimal("240") }, [sell("a", 1n, "180")]);

    expect(entries[0]?.costOfSale?.toFixed(10)).toBe("120.0000000000");
    expect(entries[0]?.balanceQuantity).toBe(1n);
  });

  it("keeps quantities beyond 2^31 exact", () => {
    const { entries, final } = replay(ZERO, [buy("a", 3000000000n, "100")]);

    expect(entries[0]?.balanceQuantity).toBe(3000000000n);
    expect(final.quantity).toBe(3000000000n);
  });

  it("leaves sale fields empty on buys", () => {
    const { entries } = replay(ZERO, [buy("a", 1n, "10")]);

    expect(entries[0]).toMatchObject({ costOfSale: null, profit: null, balanceQuantity: 1n });
  });
});
