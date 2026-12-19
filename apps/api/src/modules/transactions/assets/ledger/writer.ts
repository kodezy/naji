import { Prisma } from "@naji/database";

import { Decimal } from "../../../../shared/money/decimal.js";
import { assetTrade } from "./asset-trade.js";
import { type LedgerEntry, replay } from "./replay.js";

export type Position = { occurredOn: Date; sequence: bigint };

export async function lockStocks(tx: Prisma.TransactionClient, stockIds: string[]): Promise<void> {
  const ids = [...new Set(stockIds)].sort();

  if (ids.length === 0) {
    return;
  }

  await tx.$queryRaw`SELECT "id" FROM "stock" WHERE "id" IN (${Prisma.join(ids)}) ORDER BY "id" FOR UPDATE`;
}

export async function rebuildFrom(tx: Prisma.TransactionClient, stockId: string, from: Position): Promise<void> {
  const before = await balanceBefore(tx, stockId, from);
  const stored = await tx.transaction.findMany({
    where: {
      stockId,
      recordKind: "ASSET",
      OR: [{ occurredOn: { gt: from.occurredOn } }, { occurredOn: from.occurredOn, sequence: { gte: from.sequence } }],
    },
    orderBy: [{ occurredOn: "asc" }, { sequence: "asc" }],
  });
  const rows = stored.map(assetTrade);
  const entries: LedgerEntry[] = rows.map((row) => ({
    id: row.id,
    type: row.type,
    quantity: row.quantity,
    total: new Decimal(row.total.toString()),
  }));
  const { entries: replayed, final } = replay(before, entries);

  for (const [index, entry] of replayed.entries()) {
    const row = rows[index];

    if (row && !isUpToDate(row, entry)) {
      await tx.transaction.update({
        where: { id: entry.id },
        data: {
          costOfSale: entry.costOfSale?.toFixed(10) ?? null,
          profit: entry.profit?.toFixed(10) ?? null,
          balanceQuantity: entry.balanceQuantity,
          balanceCost: entry.balanceCost.toFixed(10),
        },
      });
    }
  }

  await tx.stock.update({ where: { id: stockId }, data: { quantity: final.quantity, cost: final.cost.toFixed(10) } });
}

export function isBefore(left: Position, right: Position): boolean {
  const difference = left.occurredOn.getTime() - right.occurredOn.getTime();

  return difference < 0 || (difference === 0 && left.sequence < right.sequence);
}

async function balanceBefore(tx: Prisma.TransactionClient, stockId: string, from: Position) {
  const stored = await tx.transaction.findFirst({
    where: {
      stockId,
      recordKind: "ASSET",
      OR: [{ occurredOn: { lt: from.occurredOn } }, { occurredOn: from.occurredOn, sequence: { lt: from.sequence } }],
    },
    orderBy: [{ occurredOn: "desc" }, { sequence: "desc" }],
  });

  const previous = stored && assetTrade(stored);

  return previous
    ? { quantity: previous.balanceQuantity, cost: new Decimal(previous.balanceCost.toString()) }
    : { quantity: 0n, cost: new Decimal(0) };
}

function isUpToDate(
  row: {
    costOfSale: Prisma.Decimal | null;
    profit: Prisma.Decimal | null;
    balanceQuantity: bigint;
    balanceCost: Prisma.Decimal;
  },
  entry: { costOfSale: Decimal | null; profit: Decimal | null; balanceQuantity: bigint; balanceCost: Decimal },
): boolean {
  return (
    row.balanceQuantity === entry.balanceQuantity &&
    row.balanceCost.equals(entry.balanceCost.toFixed(10)) &&
    sameDecimal(row.costOfSale, entry.costOfSale) &&
    sameDecimal(row.profit, entry.profit)
  );
}

function sameDecimal(stored: Prisma.Decimal | null, computed: Decimal | null): boolean {
  if (stored === null || computed === null) {
    return stored === computed;
  }

  return stored.equals(computed.toFixed(10));
}
