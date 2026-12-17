import type { Prisma } from "@naji/database";
import type { TransactionDto } from "@naji/schemas";

import { toIsoDateTime } from "../../shared/date/iso-date.js";
import { toSafeInteger } from "../../shared/money/quantity.js";
import { assetTrade } from "./ledger/asset-trade.js";

export const TRANSACTION_INCLUDE = {
  asset: { select: { id: true, name: true } },
  account: { select: { id: true, name: true } },
  server: { select: { id: true, name: true } },
  customer: { select: { id: true, name: true } },
  media: { select: { id: true }, orderBy: { position: "asc" as const } },
} satisfies Prisma.TransactionInclude;

export type TransactionWithRelations = Prisma.TransactionGetPayload<{ include: typeof TRANSACTION_INCLUDE }>;

export function mediaUrl(transactionId: string, mediaId: string): string {
  return `/api/transactions/${transactionId}/media/${mediaId}`;
}

export function toTransactionDto(stored: TransactionWithRelations): TransactionDto {
  const row = assetTrade(stored);
  const { asset } = row;

  if (!asset) {
    throw new Error(`Transaction ${row.id} has no asset`);
  }

  const quantity = toSafeInteger(row.quantity);

  return {
    id: row.id,
    type: row.type,
    gameId: row.gameId,
    accountId: row.accountId,
    assetId: row.assetId,
    serverId: row.serverId,
    customerId: row.customerId,
    quantity,
    total: row.total.toFixed(2),
    unitPrice: row.total.dividedBy(row.quantity.toString()).toFixed(2),
    occurredOn: toIsoDateTime(row.occurredOn),
    description: row.description,
    costOfSale: row.costOfSale?.toFixed(2) ?? null,
    profit: row.profit?.toFixed(2) ?? null,
    createdAt: row.createdAt.toISOString(),
    asset: { id: asset.id, name: asset.name },
    account: row.account,
    server: row.server,
    customer: row.customer,
    media: row.media.map(({ id }) => ({ id, url: mediaUrl(row.id, id) })),
  };
}
