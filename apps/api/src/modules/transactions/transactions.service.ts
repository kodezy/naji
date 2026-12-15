import { randomUUID } from "node:crypto";

import type { Prisma } from "@naji/database";
import {
  type Balance,
  type BalanceQuery,
  type CreateTransactionInput,
  MAX_TRANSACTION_PHOTOS,
  type Suggestion,
  type TransactionDto,
  type TransactionListQuery,
  type TransactionLocation,
  type TransactionLocationQuery,
  type TransactionMediaDto,
  type TransactionPage,
  type UpdateTransactionInput,
} from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { APP_CONFIG, type AppConfig } from "../../app/config.js";
import { fromIsoDateTime } from "../../shared/date/iso-date.js";
import { conflict, invalidMedia, invalidReference, mediaLimit, notFound } from "../../shared/http/app-error.js";
import { Decimal } from "../../shared/money/decimal.js";
import { toSafeInteger } from "../../shared/money/quantity.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { isUniqueViolation, uniqueName } from "../../shared/prisma/unique-violation.js";
import { StorageService } from "../../shared/storage/storage.service.js";
import { claimKey, completeKey } from "./idempotency/idempotency.js";
import { requestHash } from "./idempotency/request-hash.js";
import { isBefore, lockStocks, type Position, rebuildFrom } from "./ledger/writer.js";
import { processTransactionPhoto } from "./process-photo.js";
import { TRANSACTION_INCLUDE, toTransactionDto } from "./transaction.mapper.js";
import { transactionListOrder, transactionListScope } from "./transaction-list.js";

type Tx = Prisma.TransactionClient;

type References = {
  gameId: string;
  accountId: string | null;
  assetId: string;
  serverId: string | null;
  customerId: string | null;
};

type TransactionFields = Pick<
  CreateTransactionInput,
  "gameId" | "accountId" | "serverId" | "type" | "quantity" | "total" | "occurredOn" | "description"
> & {
  assetId?: string;
  newAsset?: CreateTransactionInput["newAsset"];
  customerId?: string;
  newCustomer?: CreateTransactionInput["newCustomer"];
};

@Injectable()
export class TransactionsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(StorageService) private readonly storage: StorageService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async list(userId: string, query: TransactionListQuery): Promise<TransactionPage> {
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

        return {
          items: ids.flatMap((id) => byId.get(id) ?? []).map(toTransactionDto),
          page,
          pageSize,
          total: toSafeInteger(total),
        };
      },
      { isolationLevel: "RepeatableRead" },
    );
  }

  async location(userId: string, id: string, query: TransactionLocationQuery): Promise<TransactionLocation> {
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

    if (!row) {
      throw notFound();
    }

    return { page: Math.floor(toSafeInteger(row.preceding) / query.pageSize) + 1 };
  }

  async get(userId: string, id: string): Promise<TransactionDto> {
    const row = await this.prisma.transaction.findFirst({ where: { id, userId }, include: TRANSACTION_INCLUDE });

    if (!row) {
      throw notFound();
    }

    return toTransactionDto(row);
  }

  async suggestion(userId: string): Promise<Suggestion> {
    return this.prisma.transaction.findFirst({
      where: { userId },
      orderBy: { sequence: "desc" },
      select: { gameId: true, accountId: true, serverId: true },
    });
  }

  async balance(userId: string, { accountId, assetId, serverId }: BalanceQuery): Promise<Balance> {
    const selectedAccount = accountId ?? null;
    const selectedServer = serverId ?? null;
    const stocks = await this.prisma.stock.findMany({
      where: { userId, assetId, quantity: { not: 0n } },
      select: {
        accountId: true,
        serverId: true,
        quantity: true,
        cost: true,
        account: { select: { name: true } },
        server: { select: { name: true } },
      },
    });
    const holdings = stocks.flatMap((row) =>
      row.quantity > 0n
        ? [
            {
              accountId: row.accountId,
              accountName: row.account?.name ?? null,
              serverId: row.serverId,
              serverName: row.server?.name ?? null,
              quantity: toSafeInteger(row.quantity),
            },
          ]
        : [],
    );
    const stock = stocks.find((row) => row.accountId === selectedAccount && row.serverId === selectedServer);

    if (!stock) {
      return { quantity: 0, cost: "0.00", averageCost: null, holdings };
    }

    const cost = new Decimal(stock.cost.toString());

    return {
      quantity: toSafeInteger(stock.quantity),
      cost: cost.toFixed(2),
      averageCost: stock.quantity > 0n ? cost.dividedBy(stock.quantity.toString()).toFixed(2) : null,
      holdings,
    };
  }

  create(userId: string, key: string, input: CreateTransactionInput): Promise<TransactionDto> {
    return this.prisma.$transaction(async (tx) => {
      const claim = await claimKey(tx, userId, key, requestHash(input));

      if (claim.replay) {
        return claim.replay;
      }

      const references = await this.resolveReferences(tx, userId, input);
      const stockId = await this.ensureStock(tx, userId, references);

      await lockStocks(tx, [stockId]);

      const row = await tx.transaction.create({
        data: { userId, stockId, ...this.rowData(input, references), balanceQuantity: 0n, balanceCost: 0 },
      });

      await rebuildFrom(tx, stockId, { occurredOn: row.occurredOn, sequence: row.sequence });

      const response = await this.load(tx, row.id);

      await completeKey(tx, userId, key, response);

      return response;
    });
  }

  update(userId: string, id: string, input: UpdateTransactionInput): Promise<TransactionDto> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await this.findOwned(tx, userId, id);
      const references = await this.resolveReferences(tx, userId, input);
      const targetStockId = await this.ensureStock(tx, userId, references);

      await lockStocks(tx, [existing.stockId, targetStockId]);
      await this.requireUnchanged(tx, existing);

      const row = await tx.transaction.update({
        where: { id },
        data: { stockId: targetStockId, ...this.rowData(input, references) },
      });
      const oldPosition = { occurredOn: existing.occurredOn, sequence: existing.sequence };
      const newPosition = { occurredOn: row.occurredOn, sequence: row.sequence };

      if (existing.stockId === targetStockId) {
        await rebuildFrom(tx, targetStockId, isBefore(newPosition, oldPosition) ? newPosition : oldPosition);
      } else {
        await rebuildFrom(tx, existing.stockId, oldPosition);
        await rebuildFrom(tx, targetStockId, newPosition);
      }

      return this.load(tx, id);
    });
  }

  async remove(userId: string, id: string): Promise<void> {
    const keys = await this.prisma.$transaction(async (tx) => {
      const existing = await this.findOwned(tx, userId, id);
      const media = await tx.transactionMedia.findMany({ where: { transactionId: id }, select: { storageKey: true } });

      await lockStocks(tx, [existing.stockId]);
      await this.requireUnchanged(tx, existing);
      await tx.transaction.delete({ where: { id } });
      await rebuildFrom(tx, existing.stockId, { occurredOn: existing.occurredOn, sequence: existing.sequence });

      return media.map(({ storageKey }) => storageKey);
    });

    await Promise.all(keys.map((key) => this.storage.delete(this.config.s3.bucket, key).catch(() => undefined)));
  }

  async removeMany(userId: string, ids: string[]): Promise<void> {
    const keys = await this.prisma.$transaction(async (tx) => {
      const rows = await tx.transaction.findMany({ where: { userId, id: { in: ids } } });

      if (rows.length !== ids.length) {
        throw notFound();
      }

      await lockStocks(
        tx,
        rows.map(({ stockId }) => stockId),
      );

      const current = await tx.transaction.findMany({
        where: { id: { in: ids } },
        select: { id: true, stockId: true },
      });
      const stockOf = new Map(current.map(({ id, stockId }) => [id, stockId]));

      if (rows.some(({ id, stockId }) => stockOf.get(id) !== stockId)) {
        throw conflict("A transaction changed while it was being deleted; try again");
      }

      const media = await tx.transactionMedia.findMany({
        where: { transactionId: { in: ids } },
        select: { storageKey: true },
      });

      await tx.transaction.deleteMany({ where: { userId, id: { in: ids } } });

      for (const [stockId, from] of earliestByStock(rows)) {
        await rebuildFrom(tx, stockId, from);
      }

      return media.map(({ storageKey }) => storageKey);
    });

    await Promise.all(keys.map((key) => this.storage.delete(this.config.s3.bucket, key).catch(() => undefined)));
  }

  async addMedia(
    userId: string,
    transactionId: string,
    file: { buffer: Buffer; mimetype: string; size: number } | undefined,
  ): Promise<TransactionMediaDto> {
    if (!file) {
      throw invalidMedia();
    }

    const owned = await this.prisma.transaction.findFirst({
      where: { id: transactionId, userId },
      select: { id: true },
    });

    if (!owned) {
      throw notFound();
    }

    const taken = await this.prisma.transactionMedia.findMany({
      where: { transactionId, userId },
      select: { position: true },
    });

    if (taken.length >= MAX_TRANSACTION_PHOTOS) {
      throw mediaLimit();
    }

    const used = new Set(taken.map(({ position }) => position));
    const position = PHOTO_SLOTS.find((slot) => !used.has(slot));

    if (position === undefined) {
      throw mediaLimit();
    }

    const jpeg = await processTransactionPhoto(file);
    const id = randomUUID();
    const storageKey = `${userId}/${transactionId}/${id}.jpg`;

    await this.storage.put(this.config.s3.bucket, storageKey, jpeg, "image/jpeg");

    try {
      await this.prisma.transactionMedia.create({
        data: { id, userId, transactionId, position, storageKey },
      });
    } catch (error) {
      await this.storage.delete(this.config.s3.bucket, storageKey).catch(() => undefined);

      if (isUniqueViolation(error)) {
        throw mediaLimit();
      }

      throw error;
    }

    return { id, url: `/api/transactions/${transactionId}/media/${id}` };
  }

  async getMedia(userId: string, transactionId: string, mediaId: string): Promise<Uint8Array> {
    const row = await this.prisma.transactionMedia.findFirst({
      where: { id: mediaId, transactionId, userId },
    });

    if (!row) {
      throw notFound();
    }

    try {
      return await this.storage.get(this.config.s3.bucket, row.storageKey);
    } catch {
      throw notFound();
    }
  }

  async removeMedia(userId: string, transactionId: string, mediaId: string): Promise<void> {
    const row = await this.prisma.transactionMedia.findFirst({
      where: { id: mediaId, transactionId, userId },
    });

    if (!row) {
      throw notFound();
    }

    await this.storage.delete(this.config.s3.bucket, row.storageKey);
    await this.prisma.transactionMedia.delete({ where: { id: row.id } });
  }

  private rowData(input: TransactionFields, references: References) {
    return {
      ...references,
      type: input.type,
      quantity: BigInt(input.quantity),
      total: input.total,
      occurredOn: fromIsoDateTime(input.occurredOn),
      description: input.description || null,
    };
  }

  private async resolveReferences(tx: Tx, userId: string, input: TransactionFields): Promise<References> {
    const game = await tx.game.findFirst({ where: { id: input.gameId, userId } });

    if (!game) {
      throw invalidReference("The game does not exist");
    }

    const accountId = await this.resolveAccount(tx, userId, game.id, input.accountId);
    const assetId = await this.resolveAsset(tx, userId, game.id, input);
    const serverId = await this.resolveServer(tx, userId, game.id, input.serverId);
    const customerId = await this.resolveCustomer(tx, userId, input);

    return { gameId: game.id, accountId, assetId, serverId, customerId };
  }

  private async resolveAsset(tx: Tx, userId: string, gameId: string, input: TransactionFields) {
    const { newAsset } = input;

    if (newAsset) {
      const category = await tx.category.findFirst({ where: { id: newAsset.categoryId, userId, gameId } });

      if (!category) {
        throw invalidReference("The category does not belong to this game");
      }

      const asset = await uniqueName(
        () => tx.asset.create({ data: { userId, gameId, categoryId: category.id, name: newAsset.name } }),
        undefined,
        { field: "assetId" },
      );

      return asset.id;
    }

    const asset = await tx.asset.findFirst({ where: { id: input.assetId, userId, gameId } });

    if (!asset) {
      throw invalidReference("The asset does not belong to the game");
    }

    return asset.id;
  }

  private async resolveAccount(tx: Tx, userId: string, gameId: string, accountId: string | undefined) {
    if (!accountId) {
      return null;
    }

    if (!(await tx.account.findFirst({ where: { id: accountId, userId, gameId }, select: { id: true } }))) {
      throw invalidReference("The account does not belong to the game");
    }

    return accountId;
  }

  private async resolveServer(tx: Tx, userId: string, gameId: string, serverId: string | undefined) {
    if (!serverId) {
      return null;
    }

    if (!(await tx.server.findFirst({ where: { id: serverId, userId, gameId }, select: { id: true } }))) {
      throw invalidReference("The server does not belong to the game");
    }

    return serverId;
  }

  private async resolveCustomer(tx: Tx, userId: string, input: TransactionFields): Promise<string | null> {
    const { newCustomer } = input;

    if (newCustomer) {
      const customer = await uniqueName(() => tx.customer.create({ data: { userId, ...newCustomer } }));

      return customer.id;
    }

    if (!input.customerId) {
      return null;
    }

    if (!(await tx.customer.findFirst({ where: { id: input.customerId, userId }, select: { id: true } }))) {
      throw invalidReference("The customer does not exist");
    }

    return input.customerId;
  }

  private async ensureStock(tx: Tx, userId: string, references: References): Promise<string> {
    const { gameId, accountId, assetId, serverId } = references;

    await tx.$executeRaw`
      INSERT INTO "stock" ("id", "userId", "gameId", "accountId", "assetId", "serverId")
      VALUES (${randomUUID()}, ${userId}, ${gameId}, ${accountId}::text, ${assetId}, ${serverId}::text)
      ON CONFLICT ("accountId", "assetId", "serverId") DO NOTHING
    `;

    const stock = await tx.stock.findFirstOrThrow({ where: { accountId, assetId, serverId } });

    return stock.id;
  }

  private async findOwned(tx: Tx, userId: string, id: string) {
    const row = await tx.transaction.findFirst({ where: { id, userId } });

    if (!row) {
      throw notFound();
    }

    return row;
  }

  private async requireUnchanged(tx: Tx, existing: { id: string; stockId: string }) {
    const current = await tx.transaction.findUnique({ where: { id: existing.id }, select: { stockId: true } });

    if (current?.stockId !== existing.stockId) {
      throw conflict("The transaction changed while it was being edited; try again");
    }
  }

  private async load(tx: Tx, id: string): Promise<TransactionDto> {
    return toTransactionDto(await tx.transaction.findUniqueOrThrow({ where: { id }, include: TRANSACTION_INCLUDE }));
  }
}

function earliestByStock(rows: { stockId: string; occurredOn: Date; sequence: bigint }[]): Map<string, Position> {
  const earliest = new Map<string, Position>();

  for (const { stockId, occurredOn, sequence } of rows) {
    const known = earliest.get(stockId);

    if (!known || isBefore({ occurredOn, sequence }, known)) {
      earliest.set(stockId, { occurredOn, sequence });
    }
  }

  return earliest;
}

const PHOTO_SLOTS = Array.from({ length: MAX_TRANSACTION_PHOTOS }, (_, slot) => slot);
