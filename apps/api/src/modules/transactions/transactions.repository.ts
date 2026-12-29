import { Prisma } from "@naji/database";
import type { TransactionListQuery, TransactionLocationQuery } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { toSafeInteger } from "../../shared/money/quantity.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { TRANSACTION_INCLUDE } from "./transaction.mapper.js";
import { transactionListOrder, transactionListScope } from "./transaction-list.js";

export type Tx = Prisma.TransactionClient;
export type TransactionRemoval = { ids: string[] } | { customerId: string } | { gameId: string };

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
    return this.prisma.transaction.findFirst({ where: { id, userId }, include: TRANSACTION_INCLUDE });
  }

  latestPlace(userId: string) {
    return this.prisma.transaction.findFirst({
      where: { userId },
      orderBy: { sequence: "desc" },
      select: { gameId: true, accountId: true, serverId: true },
    });
  }

  async lockGameReference(tx: Tx, userId: string, id: string) {
    const games = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "game" WHERE "userId" = ${userId} AND "id" = ${id} FOR KEY SHARE
    `;

    return games.length > 0;
  }

  findAccount(tx: Tx, userId: string, id: string) {
    return tx.account.findFirst({ where: { id, userId }, select: { id: true, gameId: true } });
  }

  findServer(tx: Tx, userId: string, id: string) {
    return tx.server.findFirst({ where: { id, userId }, select: { id: true, gameId: true } });
  }

  async lockCustomerReference(tx: Tx, userId: string, id: string) {
    const customers = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "customer" WHERE "userId" = ${userId} AND "id" = ${id} FOR KEY SHARE
    `;

    return customers.length > 0;
  }

  findOwned(tx: Tx, userId: string, id: string) {
    return tx.transaction.findFirst({ where: { id, userId } });
  }

  findForRemoval(tx: Tx, userId: string, scope: TransactionRemoval) {
    return tx.transaction.findMany({ where: { userId, ...removalWhere(scope) } });
  }

  async lockForRemoval(tx: Tx, userId: string, scope: TransactionRemoval) {
    const filter =
      "ids" in scope
        ? Prisma.sql`"id" = ANY(${scope.ids}::text[])`
        : "customerId" in scope
          ? Prisma.sql`"customerId" = ${scope.customerId}`
          : Prisma.sql`"gameId" = ${scope.gameId}`;

    await tx.$queryRaw`
      SELECT "id" FROM "transaction" WHERE "userId" = ${userId} AND ${filter} ORDER BY "id" FOR UPDATE
    `;
  }

  async mediaKeys(tx: Tx, userId: string, scope: TransactionRemoval) {
    const media = await tx.transactionMedia.findMany({
      where: { userId, transaction: { userId, ...removalWhere(scope) } },
      select: { storageKey: true },
    });

    return media.map(({ storageKey }) => storageKey);
  }

  async mediaKeysOfUser(tx: Tx, userId: string) {
    const media = await tx.transactionMedia.findMany({ where: { userId }, select: { storageKey: true } });

    return media.map(({ storageKey }) => storageKey);
  }

  async removeMany(tx: Tx, userId: string, scope: TransactionRemoval) {
    await tx.transaction.deleteMany({ where: { userId, ...removalWhere(scope) } });
  }

  async lockStocksOfGame(tx: Tx, userId: string, gameId: string) {
    await tx.$queryRaw`
      SELECT "id" FROM "stock" WHERE "userId" = ${userId} AND "gameId" = ${gameId} ORDER BY "id" FOR UPDATE
    `;
  }

  async removeStocksOfGame(tx: Tx, userId: string, gameId: string) {
    await tx.stock.deleteMany({ where: { userId, gameId } });
  }

  async removeAll(tx: Tx, userId: string) {
    await tx.transaction.deleteMany({ where: { userId } });
    await tx.stock.deleteMany({ where: { userId } });
  }
}

function removalWhere(scope: TransactionRemoval): Prisma.TransactionWhereInput {
  if ("ids" in scope) {
    return { id: { in: scope.ids } };
  }

  return "customerId" in scope ? { customerId: scope.customerId } : { gameId: scope.gameId };
}
