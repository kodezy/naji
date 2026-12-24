import { Prisma } from "@naji/database";
import { INVENTORY_COST_SCALE } from "@naji/schemas";

import { stockLimit } from "../../../../shared/http/app-error.js";
import { Decimal } from "../../../../shared/money/decimal.js";
import { assetTrade } from "./asset-trade.js";
import { type LedgerEntry, type ReplayedEntry, replay } from "./replay.js";

const MAX_QUANTITY = BigInt(Number.MAX_SAFE_INTEGER);

export type Position = { occurredOn: Date; sequence: bigint };

export async function lockStocks(tx: Prisma.TransactionClient, userId: string, stockIds: string[]): Promise<void> {
  const ids = [...new Set(stockIds)].sort();

  if (ids.length === 0) {
    return;
  }

  await tx.$queryRaw`
    SELECT "id" FROM "stock" WHERE "userId" = ${userId} AND "id" IN (${Prisma.join(ids)}) ORDER BY "id" FOR UPDATE
  `;
}

export async function rebuildFrom(
  tx: Prisma.TransactionClient,
  userId: string,
  stockId: string,
  from: Position,
): Promise<void> {
  const before = await balanceBefore(tx, userId, stockId, from);
  const stored = await tx.transaction.findMany({
    where: {
      userId,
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

  if (exceedsQuantity(replayed) && !exceedsQuantity(rows)) {
    throw stockLimit();
  }

  await saveEntries(
    tx,
    userId,
    replayed.filter((entry, index) => {
      const row = rows[index];

      return row && !isUpToDate(row, entry);
    }),
  );

  const { assetId, quantity: previous } = await tx.stock.findUniqueOrThrow({ where: { id: stockId, userId } });

  await tx.stock.update({
    where: { id: stockId, userId },
    data: { quantity: final.quantity, cost: final.cost.toFixed(INVENTORY_COST_SCALE) },
  });

  if (final.quantity > previous) {
    await requireStorableStock(tx, userId, assetId);
  }
}

export function isBefore(left: Position, right: Position): boolean {
  const difference = left.occurredOn.getTime() - right.occurredOn.getTime();

  return difference < 0 || (difference === 0 && left.sequence < right.sequence);
}

async function saveEntries(tx: Prisma.TransactionClient, userId: string, entries: ReplayedEntry[]): Promise<void> {
  if (entries.length === 0) {
    return;
  }

  const changes = entries.map((entry) => ({
    id: entry.id,
    costOfSale: entry.costOfSale?.toFixed(INVENTORY_COST_SCALE) ?? null,
    profit: entry.profit?.toFixed(INVENTORY_COST_SCALE) ?? null,
    balanceQuantity: entry.balanceQuantity.toString(),
    balanceCost: entry.balanceCost.toFixed(INVENTORY_COST_SCALE),
  }));

  await tx.$executeRaw`
    UPDATE "transaction" AS t
    SET "costOfSale" = c."costOfSale",
        "profit" = c."profit",
        "balanceQuantity" = c."balanceQuantity",
        "balanceCost" = c."balanceCost"
    FROM jsonb_to_recordset(${JSON.stringify(changes)}::jsonb) AS c(
      "id" text, "costOfSale" numeric, "profit" numeric, "balanceQuantity" bigint, "balanceCost" numeric
    )
    WHERE t."id" = c."id" AND t."userId" = ${userId}
  `;
}

async function requireStorableStock(tx: Prisma.TransactionClient, userId: string, assetId: string): Promise<void> {
  const { _sum } = await tx.stock.aggregate({ where: { userId, assetId }, _sum: { quantity: true } });

  if ((_sum.quantity ?? 0n) > MAX_QUANTITY) {
    throw stockLimit();
  }
}

async function balanceBefore(tx: Prisma.TransactionClient, userId: string, stockId: string, from: Position) {
  const stored = await tx.transaction.findFirst({
    where: {
      userId,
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

function exceedsQuantity(entries: { balanceQuantity: bigint }[]): boolean {
  return entries.some(({ balanceQuantity }) => balanceQuantity > MAX_QUANTITY);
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
    row.balanceCost.equals(entry.balanceCost.toFixed(INVENTORY_COST_SCALE)) &&
    sameDecimal(row.costOfSale, entry.costOfSale) &&
    sameDecimal(row.profit, entry.profit)
  );
}

function sameDecimal(stored: Prisma.Decimal | null, computed: Decimal | null): boolean {
  if (stored === null || computed === null) {
    return stored === computed;
  }

  return stored.equals(computed.toFixed(INVENTORY_COST_SCALE));
}
