import { Prisma } from "@naji/database";
import { describe, expect, it } from "vitest";

import { type TransactionWithRelations, toTransactionDto } from "../transaction.mapper.js";

function row(overrides: Partial<TransactionWithRelations> = {}): TransactionWithRelations {
  return {
    id: "t1",
    sequence: 1n,
    userId: "u",
    recordKind: "ASSET",
    stockId: "s",
    gameId: "g",
    accountId: "a",
    assetId: "x",
    serverId: "w",
    customerId: null,
    type: "SELL",
    quantity: 3n,
    total: new Prisma.Decimal("200"),
    occurredOn: new Date("2026-11-30T14:05:00.000Z"),
    description: null,
    costOfSale: new Prisma.Decimal("140.0000000000"),
    profit: new Prisma.Decimal("60.0000000000"),
    balanceQuantity: 0n,
    balanceCost: new Prisma.Decimal("0"),
    createdAt: new Date("2026-12-01T10:00:00Z"),
    asset: { id: "x", name: "Sword" },
    account: { id: "a", name: "Main" },
    server: { id: "w", name: "World 301" },
    customer: null,
    media: [],
    serviceDetail: null,
    ...overrides,
  };
}

describe("toTransactionDto", () => {
  it("formats money, quantity, and dates", () => {
    const dto = toTransactionDto(row());

    expect(dto).toMatchObject({
      total: "200.00",
      unitPrice: "66.67",
      costOfSale: "140.00",
      profit: "60.00",
      quantity: 3,
      occurredOn: "2026-11-30T14:05",
      server: { id: "w", name: "World 301" },
      customer: null,
    });
  });

  it("keeps null sale fields on a buy", () => {
    const dto = toTransactionDto(row({ type: "BUY", costOfSale: null, profit: null }));

    expect(dto).toMatchObject({ costOfSale: null, profit: null, asset: { name: "Sword" } });
  });

  it("keeps a quantity above 2^31 exact", () => {
    expect(toTransactionDto(row({ quantity: 3000000000n }))).toMatchObject({ quantity: 3000000000 });
  });

  it("throws on a quantity above the safe integer range", () => {
    expect(() => toTransactionDto(row({ quantity: BigInt(Number.MAX_SAFE_INTEGER) + 1n }))).toThrow();
  });

  it("renders a negative profit with its sign", () => {
    expect(toTransactionDto(row({ profit: new Prisma.Decimal("-20.0000000000") }))).toMatchObject({
      profit: "-20.00",
    });
  });

  it.each(["America/Sao_Paulo", "UTC", "Pacific/Kiritimati"])("keeps the calendar day under TZ=%s", (zone) => {
    const previous = process.env.TZ;
    process.env.TZ = zone;

    try {
      expect(toTransactionDto(row()).occurredOn).toBe("2026-11-30T14:05");
    } finally {
      process.env.TZ = previous;
    }
  });
});
