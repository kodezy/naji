import { randomUUID } from "node:crypto";

import type { Prisma } from "@naji/database";
import { Injectable } from "@nestjs/common";

import { TRANSACTION_INCLUDE } from "../transaction.mapper.js";
import type { Tx } from "../transactions.repository.js";

export type StockIdentity = {
  gameId: string;
  accountId: string | null;
  assetId: string;
  serverId: string | null;
};

export type AssetRow = StockIdentity & {
  customerId: string | null;
  type: Prisma.TransactionUncheckedCreateInput["type"];
  quantity: bigint;
  total: string;
  occurredOn: Date;
  description: string | null;
};

@Injectable()
export class AssetTransactionsRepository {
  findCategory(tx: Tx, userId: string, gameId: string, id: string) {
    return tx.category.findFirst({ where: { id, userId, gameId } });
  }

  createAsset(tx: Tx, userId: string, gameId: string, categoryId: string, name: string) {
    return tx.asset.create({ data: { userId, gameId, categoryId, name } });
  }

  findAsset(tx: Tx, userId: string, gameId: string, id: string) {
    return tx.asset.findFirst({ where: { id, userId, gameId } });
  }

  async ensureStock(tx: Tx, userId: string, { gameId, accountId, assetId, serverId }: StockIdentity) {
    await tx.$executeRaw`
      INSERT INTO "stock" ("id", "userId", "gameId", "accountId", "assetId", "serverId")
      VALUES (${randomUUID()}, ${userId}, ${gameId}, ${accountId}::text, ${assetId}, ${serverId}::text)
      ON CONFLICT ("accountId", "assetId", "serverId") DO NOTHING
    `;

    const stock = await tx.stock.findFirstOrThrow({ where: { userId, accountId, assetId, serverId } });

    return stock.id;
  }

  create(tx: Tx, userId: string, stockId: string, row: AssetRow) {
    return tx.transaction.create({ data: { userId, stockId, ...row, balanceQuantity: 0n, balanceCost: 0 } });
  }

  update(tx: Tx, userId: string, id: string, stockId: string, row: AssetRow) {
    return tx.transaction.update({ where: { id, userId }, data: { stockId, ...row } });
  }

  load(tx: Tx, userId: string, id: string) {
    return tx.transaction.findUniqueOrThrow({ where: { id, userId }, include: TRANSACTION_INCLUDE });
  }

  async currentStockIds(tx: Tx, userId: string, ids: string[]) {
    const rows = await tx.transaction.findMany({
      where: { userId, id: { in: ids } },
      select: { id: true, stockId: true },
    });

    return new Map(rows.map(({ id, stockId }) => [id, stockId]));
  }
}
