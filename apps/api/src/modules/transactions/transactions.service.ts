import { randomUUID } from "node:crypto";

import type { Prisma } from "@naji/database";
import type {
  Balance,
  BalanceQuery,
  CreateTransactionInput,
  SortOrder,
  Suggestion,
  TransactionDto,
  TransactionListQuery,
  TransactionMediaDto,
  TransactionPage,
  TransactionSort,
  UpdateTransactionInput,
} from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { APP_CONFIG, type AppConfig } from "../../app/config.js";
import { fromIsoDateTime } from "../../shared/date/iso-date.js";
import { AppError, invalidMedia, invalidReference, mediaLimit, notFound } from "../../shared/http/app-error.js";
import { Decimal } from "../../shared/money/decimal.js";
import { toSafeInteger } from "../../shared/money/quantity.js";
import { ObjectStorageService } from "../../shared/object-storage/object-storage.service.js";
import { anyOf } from "../../shared/prisma/any-of.js";
import { dateRange } from "../../shared/prisma/date-range.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { isUniqueViolation, uniqueName } from "../../shared/prisma/unique-violation.js";
import { claimKey, completeKey } from "./idempotency/idempotency.js";
import { requestHash } from "./idempotency/request-hash.js";
import { isBefore, lockStocks, type Position, rebuildFrom } from "./ledger/writer.js";
import { MAX_TRANSACTION_PHOTOS, processTransactionPhoto } from "./process-photo.js";
import { TRANSACTION_INCLUDE, toTransactionDto } from "./transaction.mapper.js";

type Tx = Prisma.TransactionClient;

type References = {
  gameId: string;
  accountId: string | null;
  assetId: string;
  worldId: string | null;
  customerId: string | null;
};

type TransactionFields = Pick<
  CreateTransactionInput,
  "gameId" | "accountId" | "worldId" | "type" | "quantity" | "total" | "occurredOn" | "description"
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
    @Inject(ObjectStorageService) private readonly storage: ObjectStorageService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async list(userId: string, query: TransactionListQuery): Promise<TransactionPage> {
    const { page, pageSize, sort, order } = query;
    const where = this.listFilter(userId, query);
    const [rows, total] =
      sort === "customer"
        ? await this.listByCustomer(where, query)
        : sort === "unitPrice"
          ? await this.listByUnitPrice(where, query)
          : await this.prisma.$transaction([
              this.prisma.transaction.findMany({
                where,
                include: TRANSACTION_INCLUDE,
                orderBy: listOrder(sort, order),
                skip: (page - 1) * pageSize,
                take: pageSize,
              }),
              this.prisma.transaction.count({ where }),
            ]);

    return { items: rows.map(toTransactionDto), page, pageSize, total };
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
      select: { gameId: true, accountId: true, worldId: true },
    });
  }

  async balance(userId: string, { accountId, assetId, worldId }: BalanceQuery): Promise<Balance> {
    const selectedAccount = accountId ?? null;
    const selectedWorld = worldId ?? null;
    const stocks = await this.prisma.stock.findMany({
      where: { userId, assetId, quantity: { not: 0n } },
      select: {
        accountId: true,
        worldId: true,
        quantity: true,
        cost: true,
        account: { select: { name: true } },
        world: { select: { name: true } },
      },
    });
    const holdings = stocks.flatMap((row) =>
      row.quantity > 0n
        ? [
            {
              accountId: row.accountId,
              accountName: row.account?.name ?? null,
              worldId: row.worldId,
              worldName: row.world?.name ?? null,
              quantity: toSafeInteger(row.quantity),
            },
          ]
        : [],
    );
    const stock = stocks.find((row) => row.accountId === selectedAccount && row.worldId === selectedWorld);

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

      await this.rebuild(tx, stockId, { occurredOn: row.occurredOn, sequence: row.sequence });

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
        await this.rebuild(tx, targetStockId, isBefore(newPosition, oldPosition) ? newPosition : oldPosition);
      } else {
        await this.rebuild(tx, existing.stockId, oldPosition);
        await this.rebuild(tx, targetStockId, newPosition);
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
      await this.rebuild(tx, existing.stockId, { occurredOn: existing.occurredOn, sequence: existing.sequence });

      return media.map(({ storageKey }) => storageKey);
    });

    const bucket = this.mediaBucket();

    await Promise.all(keys.map((key) => this.storage.delete(bucket, key).catch(() => undefined)));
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
        throw new AppError(409, "CONFLICT", "A transaction changed while it was being deleted; try again");
      }

      const media = await tx.transactionMedia.findMany({
        where: { transactionId: { in: ids } },
        select: { storageKey: true },
      });

      await tx.transaction.deleteMany({ where: { userId, id: { in: ids } } });

      for (const [stockId, from] of earliestByStock(rows)) {
        await this.rebuild(tx, stockId, from);
      }

      return media.map(({ storageKey }) => storageKey);
    });

    const bucket = this.mediaBucket();

    await Promise.all(keys.map((key) => this.storage.delete(bucket, key).catch(() => undefined)));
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
    const position = [0, 1, 2].find((slot) => !used.has(slot));

    if (position === undefined) {
      throw mediaLimit();
    }

    const jpeg = await processTransactionPhoto(file);
    const id = randomUUID();
    const storageKey = `${userId}/${transactionId}/${id}.jpg`;

    await this.storage.put(this.mediaBucket(), storageKey, jpeg, "image/jpeg");

    try {
      await this.prisma.transactionMedia.create({
        data: { id, userId, transactionId, position, storageKey },
      });
    } catch (error) {
      await this.storage.delete(this.mediaBucket(), storageKey).catch(() => undefined);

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
      return await this.storage.get(this.mediaBucket(), row.storageKey);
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

    await this.storage.delete(this.mediaBucket(), row.storageKey);
    await this.prisma.transactionMedia.delete({ where: { id: row.id } });
  }

  private listByCustomer(where: Prisma.TransactionWhereInput, { page, pageSize, order }: TransactionListQuery) {
    const named = { AND: [where, { customerId: { not: null } }] };
    const unnamed = { AND: [where, { customerId: null }] };
    const skip = (page - 1) * pageSize;

    return this.prisma.$transaction(async (tx) => {
      const namedCount = await tx.transaction.count({ where: named });
      const unnamedCount = await tx.transaction.count({ where: unnamed });
      const first =
        skip < namedCount
          ? await tx.transaction.findMany({
              where: named,
              include: TRANSACTION_INCLUDE,
              orderBy: [{ customer: { name: order } }, ...NEWEST_FIRST],
              skip,
              take: pageSize,
            })
          : [];
      const rest = pageSize - first.length;
      const second =
        rest > 0
          ? await tx.transaction.findMany({
              where: unnamed,
              include: TRANSACTION_INCLUDE,
              orderBy: NEWEST_FIRST,
              skip: Math.max(0, skip - namedCount),
              take: rest,
            })
          : [];

      return [[...first, ...second], namedCount + unnamedCount] as const;
    });
  }

  private listByUnitPrice(where: Prisma.TransactionWhereInput, { page, pageSize, order }: TransactionListQuery) {
    const skip = (page - 1) * pageSize;

    return this.prisma.$transaction(async (tx) => {
      const ranked = await tx.transaction.findMany({
        where,
        select: { id: true, total: true, quantity: true, occurredOn: true, sequence: true },
      });

      ranked.sort((left, right) => compareUnitPrice(left, right, order));

      const ids = ranked.slice(skip, skip + pageSize).map((row) => row.id);
      const rows =
        ids.length === 0
          ? []
          : await tx.transaction.findMany({ where: { id: { in: ids } }, include: TRANSACTION_INCLUDE });
      const byId = new Map(rows.map((row) => [row.id, row]));

      return [ids.flatMap((id) => byId.get(id) ?? []), ranked.length] as const;
    });
  }

  private listFilter(userId: string, query: TransactionListQuery): Prisma.TransactionWhereInput {
    const { gameId, accountId, worldId, categoryId, assetId, customerId, from, to, q } = query;
    const contains = q ? { contains: q, mode: "insensitive" as const } : undefined;

    return {
      userId,
      gameId: anyOf(gameId),
      accountId: anyOf(accountId),
      worldId: anyOf(worldId),
      assetId: anyOf(assetId),
      customerId: anyOf(customerId),
      asset: categoryId ? { categoryId: anyOf(categoryId) } : undefined,
      occurredOn: dateRange(from, to),
      OR: contains
        ? [{ asset: { name: contains } }, { customer: { name: contains } }, { description: contains }]
        : undefined,
    };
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
    const worldId = await this.resolveWorld(tx, userId, game.id, input.worldId);
    const customerId = await this.resolveCustomer(tx, userId, input);

    return { gameId: game.id, accountId, assetId, worldId, customerId };
  }

  private async resolveAsset(tx: Tx, userId: string, gameId: string, input: TransactionFields) {
    const { newAsset } = input;

    if (newAsset) {
      const category = await tx.category.findFirst({ where: { id: newAsset.categoryId, userId, gameId } });

      if (!category) {
        throw invalidReference("The category does not belong to this game");
      }

      const asset = await uniqueName(() =>
        tx.asset.create({
          data: { userId, gameId, categoryId: category.id, name: newAsset.name },
        }),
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

  private async resolveWorld(tx: Tx, userId: string, gameId: string, worldId: string | undefined) {
    if (!worldId) {
      return null;
    }

    if (!(await tx.world.findFirst({ where: { id: worldId, userId, gameId }, select: { id: true } }))) {
      throw invalidReference("The world does not belong to the game");
    }

    return worldId;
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
    const { gameId, accountId, assetId, worldId } = references;

    await tx.$executeRaw`
      INSERT INTO "stock" ("id", "userId", "gameId", "accountId", "assetId", "worldId")
      VALUES (${randomUUID()}, ${userId}, ${gameId}, ${accountId}::text, ${assetId}, ${worldId}::text)
      ON CONFLICT ("accountId", "assetId", "worldId") DO NOTHING
    `;

    const stock = await tx.stock.findFirstOrThrow({ where: { accountId, assetId, worldId } });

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
      throw new AppError(409, "CONFLICT", "The transaction changed while it was being edited; try again");
    }
  }

  private async rebuild(tx: Tx, stockId: string, from: Position): Promise<void> {
    await rebuildFrom(tx, stockId, from);
  }

  private async load(tx: Tx, id: string): Promise<TransactionDto> {
    return toTransactionDto(await tx.transaction.findUniqueOrThrow({ where: { id }, include: TRANSACTION_INCLUDE }));
  }

  private mediaBucket(): string {
    if (process.env.VITEST === "true") {
      const bucket = process.env.TEST_S3_BUCKET;

      if (!bucket || bucket === this.config.s3.bucket) {
        throw new Error("TEST_S3_BUCKET is required and must not equal S3_BUCKET");
      }

      return bucket;
    }

    return this.config.s3.bucket;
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

const NEWEST_FIRST: Prisma.TransactionOrderByWithRelationInput[] = [{ occurredOn: "desc" }, { sequence: "desc" }];

type PricedRow = { total: { toString(): string }; quantity: bigint; occurredOn: Date; sequence: bigint };

function compareUnitPrice(left: PricedRow, right: PricedRow, order: SortOrder) {
  const difference = unitPriceOf(left).comparedTo(unitPriceOf(right)) ?? 0;

  if (difference !== 0) {
    return order === "asc" ? difference : -difference;
  }

  const time = right.occurredOn.getTime() - left.occurredOn.getTime();

  if (time !== 0) {
    return time;
  }

  if (left.sequence === right.sequence) {
    return 0;
  }

  return left.sequence > right.sequence ? -1 : 1;
}

function unitPriceOf(row: PricedRow) {
  return new Decimal(row.total.toString()).dividedBy(row.quantity.toString());
}

function listOrder(
  sort: Exclude<TransactionSort, "customer" | "unitPrice">,
  order: SortOrder,
): Prisma.TransactionOrderByWithRelationInput[] {
  switch (sort) {
    case "occurredOn":
      return [{ occurredOn: order }, { sequence: order }];
    case "asset":
      return [{ asset: { name: order } }, ...NEWEST_FIRST];
    case "profit":
      return [{ profit: { sort: order, nulls: "last" } }, ...NEWEST_FIRST];
    default:
      return [{ [sort]: order }, ...NEWEST_FIRST];
  }
}
