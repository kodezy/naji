import { randomUUID } from "node:crypto";

import type { Prisma } from "@naji/database";
import type { CreateTransactionInput, TransactionListQuery, TransactionLocationQuery } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { toSafeInteger } from "../../shared/money/quantity.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { assetTrade } from "./ledger/asset-trade.js";
import { TRANSACTION_INCLUDE } from "./transaction.mapper.js";
import { transactionListOrder, transactionListScope } from "./transaction-list.js";

export type Tx = Prisma.TransactionClient;

export type StockIdentity = {
  gameId: string;
  accountId: string | null;
  assetId: string;
  serverId: string | null;
};

export type TransactionRow = StockIdentity & {
  customerId: string | null;
  type: Prisma.TransactionUncheckedCreateInput["type"];
  quantity: bigint;
  total: string;
  occurredOn: Date;
  description: string | null;
};

@Injectable()
export class TransactionsRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  transact<T>(operation: (tx: Tx) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(operation);
  }

  async page(userId: string, query: TransactionListQuery) {
    const { page, pageSize } = query;
    const scope = transactionListScope(userId, query, query.sort);
    const order = transactionListOrder(query);

    return this.prisma.$transaction(
      async (tx) => {
        const [{ ids, total }] = await tx.$queryRaw<[{ ids: string[]; total: bigint }]>`
        SELECT ARRAY(SELECT t.id ${scope} ORDER BY ${order}
                     LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}) AS ids,
               (SELECT count(*) ${transactionListScope(userId, query)}) AS total
      `;
        const rows = ids.length
          ? await tx.transaction.findMany({ where: { userId, id: { in: ids } }, include: TRANSACTION_INCLUDE })
          : [];
        const byId = new Map(rows.map((row) => [row.id, row]));

        return { rows: ids.flatMap((id) => byId.get(id) ?? []), total: toSafeInteger(total) };
      },
      { isolationLevel: "RepeatableRead" },
    );
  }

  async precedingCount(userId: string, id: string, query: TransactionLocationQuery) {
    const scope = transactionListScope(userId, query, query.sort);
    const order = transactionListOrder(query);
    const [row] = await this.prisma.$queryRaw<{ preceding: bigint }[]>`
      SELECT preceding
      FROM (
        SELECT t.id, count(*) OVER (ORDER BY ${order} ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS preceding
        ${scope}
      ) ranked
      WHERE id = ${id}
    `;

    return row ? toSafeInteger(row.preceding) : null;
  }

  find(userId: string, id: string) {
    return this.prisma.transaction.findFirst({
      where: { id, userId, recordKind: "ASSET" },
      include: TRANSACTION_INCLUDE,
    });
  }

  latestPlace(userId: string) {
    return this.prisma.transaction.findFirst({
      where: { userId },
      orderBy: { sequence: "desc" },
      select: { gameId: true, accountId: true, serverId: true },
    });
  }

  findGame(tx: Tx, userId: string, id: string) {
    return tx.game.findFirst({ where: { id, userId } });
  }

  findCategory(tx: Tx, userId: string, gameId: string, id: string) {
    return tx.category.findFirst({ where: { id, userId, gameId } });
  }

  createAsset(tx: Tx, userId: string, gameId: string, categoryId: string, name: string) {
    return tx.asset.create({ data: { userId, gameId, categoryId, name } });
  }

  findAsset(tx: Tx, userId: string, gameId: string, id: string | undefined) {
    return tx.asset.findFirst({ where: { id, userId, gameId } });
  }

  async accountInGame(tx: Tx, userId: string, gameId: string, id: string) {
    return (await tx.account.findFirst({ where: { id, userId, gameId }, select: { id: true } })) !== null;
  }

  async serverInGame(tx: Tx, userId: string, gameId: string, id: string) {
    return (await tx.server.findFirst({ where: { id, userId, gameId }, select: { id: true } })) !== null;
  }

  async customerExists(tx: Tx, userId: string, id: string) {
    return (await tx.customer.findFirst({ where: { id, userId }, select: { id: true } })) !== null;
  }

  createCustomer(tx: Tx, userId: string, data: NonNullable<CreateTransactionInput["newCustomer"]>) {
    return tx.customer.create({ data: { userId, ...data } });
  }

  async ensureStock(tx: Tx, userId: string, { gameId, accountId, assetId, serverId }: StockIdentity) {
    await tx.$executeRaw`
      INSERT INTO "stock" ("id", "userId", "gameId", "accountId", "assetId", "serverId")
      VALUES (${randomUUID()}, ${userId}, ${gameId}, ${accountId}::text, ${assetId}, ${serverId}::text)
      ON CONFLICT ("accountId", "assetId", "serverId") DO NOTHING
    `;

    const stock = await tx.stock.findFirstOrThrow({ where: { accountId, assetId, serverId } });

    return stock.id;
  }

  create(tx: Tx, userId: string, stockId: string, row: TransactionRow) {
    return tx.transaction.create({ data: { userId, stockId, ...row, balanceQuantity: 0n, balanceCost: 0 } });
  }

  update(tx: Tx, id: string, stockId: string, row: TransactionRow) {
    return tx.transaction.update({ where: { id }, data: { stockId, ...row } });
  }

  load(tx: Tx, id: string) {
    return tx.transaction.findUniqueOrThrow({ where: { id }, include: TRANSACTION_INCLUDE });
  }

  async findOwned(tx: Tx, userId: string, id: string) {
    const row = await tx.transaction.findFirst({ where: { id, userId, recordKind: "ASSET" } });

    return row && assetTrade(row);
  }

  async findManyOwned(tx: Tx, userId: string, ids: string[]) {
    const rows = await tx.transaction.findMany({ where: { userId, id: { in: ids }, recordKind: "ASSET" } });

    return rows.map(assetTrade);
  }

  async currentStockIds(tx: Tx, ids: string[]) {
    const rows = await tx.transaction.findMany({ where: { id: { in: ids } }, select: { id: true, stockId: true } });

    return new Map(rows.map(({ id, stockId }) => [id, stockId]));
  }

  async currentStockId(tx: Tx, id: string) {
    const row = await tx.transaction.findUnique({ where: { id }, select: { stockId: true } });

    return row?.stockId;
  }

  async mediaKeys(tx: Tx, transactionIds: string[]) {
    const media = await tx.transactionMedia.findMany({
      where: { transactionId: { in: transactionIds } },
      select: { storageKey: true },
    });

    return media.map(({ storageKey }) => storageKey);
  }

  async remove(tx: Tx, id: string) {
    await tx.transaction.delete({ where: { id } });
  }

  async removeMany(tx: Tx, userId: string, ids: string[]) {
    await tx.transaction.deleteMany({ where: { userId, id: { in: ids } } });
  }
}
