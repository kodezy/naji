import type { Prisma } from "@naji/database";
import {
  type AssetTransactionDto,
  categoryIconSchema,
  type ServiceTransactionDto,
  type TransactionDto,
  type TransactionMediaDto,
} from "@naji/schemas";

import { toIsoDateTime } from "../../shared/date/iso-date.js";
import { toSafeInteger } from "../../shared/money/quantity.js";
import { serviceTotal } from "../../shared/money/service-total.js";
import { assetTrade } from "./assets/ledger/asset-trade.js";

export const TRANSACTION_INCLUDE = {
  asset: { select: { id: true, name: true } },
  account: { select: { id: true, name: true } },
  server: { select: { id: true, name: true } },
  customer: { select: { id: true, name: true } },
  media: {
    select: { id: true, filename: true, mediaType: true, byteSize: true },
    orderBy: { position: "asc" as const },
  },
  serviceDetail: {
    include: { service: { include: { serviceCategory: { select: { id: true, name: true, icon: true } } } } },
  },
} satisfies Prisma.TransactionInclude;

export type TransactionWithRelations = Prisma.TransactionGetPayload<{ include: typeof TRANSACTION_INCLUDE }>;

type MediaRow = { id: string; filename: string; mediaType: string; byteSize: number | null };

export function toMediaDto(
  transactionId: string,
  { id, filename, mediaType, byteSize }: MediaRow,
): TransactionMediaDto {
  return { id, url: mediaUrl(transactionId, id), filename, mediaType, byteSize };
}

export function toTransactionDto(stored: TransactionWithRelations): TransactionDto {
  return stored.recordKind === "SERVICE" ? toServiceDto(stored) : toAssetDto(stored);
}

function toServiceDto(row: TransactionWithRelations): ServiceTransactionDto {
  const { serviceDetail: detail } = row;

  if (!detail) {
    throw new Error(`Service transaction ${row.id} has no details`);
  }

  const calculated = serviceTotal({ ...detail, price: detail.price.toFixed(2) });

  return {
    id: row.id,
    recordKind: "SERVICE",
    gameId: row.gameId,
    accountId: row.accountId,
    serverId: row.serverId,
    customerId: row.customerId,
    serviceId: detail.serviceId,
    serviceCategoryId: detail.service.serviceCategoryId,
    serviceCategory: {
      ...detail.service.serviceCategory,
      icon: categoryIconSchema.parse(detail.service.serviceCategory.icon),
    },
    name: detail.service.name,
    status: detail.status,
    pricing: detail.pricing,
    price: detail.price.toFixed(2),
    billableMinutes: detail.billableMinutes,
    startedAt: toIsoDateTime(detail.startedAt),
    completedAt: detail.completedAt ? toIsoDateTime(detail.completedAt) : null,
    occurredOn: toIsoDateTime(row.occurredOn),
    calculatedTotal: calculated?.toFixed(2) ?? null,
    total: row.total?.toFixed(2) ?? null,
    profit: row.profit?.toFixed(2) ?? null,
    description: row.description,
    createdAt: row.createdAt.toISOString(),
    account: row.account,
    server: row.server,
    customer: row.customer,
    media: row.media.map((item) => toMediaDto(row.id, item)),
  };
}

function toAssetDto(stored: TransactionWithRelations): AssetTransactionDto {
  const row = assetTrade(stored);
  const { asset } = row;

  if (!asset) {
    throw new Error(`Transaction ${row.id} has no asset`);
  }

  const quantity = toSafeInteger(row.quantity);

  return {
    id: row.id,
    recordKind: "ASSET",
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
    media: row.media.map((item) => toMediaDto(row.id, item)),
  };
}

function mediaUrl(transactionId: string, mediaId: string): string {
  return `/api/transactions/${transactionId}/media/${mediaId}`;
}
