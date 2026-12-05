import { randomUUID } from "node:crypto";

import type { Prisma } from "@naji/database";
import type {
  Balance,
  BalanceQuery,
  CreateTransactionInput,
  Suggestion,
  TransactionDto,
  TransactionListQuery,
  TransactionPage,
  UpdateTransactionInput,
} from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { AppError } from "../../shared/http/app-error.js";
import { Decimal } from "../../shared/money/decimal.js";
import { toSafeInteger } from "../../shared/money/quantity.js";
import { dateRange } from "../../shared/prisma/date-range.js";
import { PrismaService } from "../../shared/prisma/prisma.service.js";
import { isUniqueViolation } from "../../shared/prisma/unique-violation.js";
import { claimKey, completeKey } from "./idempotency/idempotency.js";
import { requestHash } from "./idempotency/request-hash.js";
import { InsufficientBalanceError } from "./ledger/replay.js";
import { isBefore, lockStocks, type Position, rebuildFrom } from "./ledger/writer.js";
import { TRANSACTION_INCLUDE, toTransactionDto } from "./transaction.mapper.js";

type Tx = Prisma.TransactionClient;

type References = {
  gameId: string;
  accountId: string;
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
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async list(userId: string, query: TransactionListQuery): Promise<TransactionPage> {
    const { page, pageSize } = query;
    const where = this.listFilter(userId, query);
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.transaction.findMany({
        where,
        include: TRANSACTION_INCLUDE,
        orderBy: [{ occurredOn: "desc" }, { sequence: "desc" }],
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
      throw new AppError(404, "NOT_FOUND", "Resource not found");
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
    const stock = await this.prisma.stock.findFirst({
      where: { userId, accountId, assetId, worldId: worldId ?? null },
    });

    if (!stock || stock.quantity === 0n) {
      return { quantity: 0, cost: "0.00", averageCost: null };
    }

    const cost = new Decimal(stock.cost.toString());

    return {
      quantity: toSafeInteger(stock.quantity),
      cost: cost.toFixed(2),
      averageCost: cost.dividedBy(stock.quantity.toString()).toFixed(2),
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

  remove(userId: string, id: string): Promise<void> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await this.findOwned(tx, userId, id);

      await lockStocks(tx, [existing.stockId]);
      await this.requireUnchanged(tx, existing);
      await tx.transaction.delete({ where: { id } });
      await this.rebuild(tx, existing.stockId, { occurredOn: existing.occurredOn, sequence: existing.sequence });
    });
  }

  private listFilter(userId: string, query: TransactionListQuery): Prisma.TransactionWhereInput {
    const { gameId, accountId, worldId, categoryId, assetId, customerId, from, to, q } = query;
    const contains = q ? { contains: q, mode: "insensitive" as const } : undefined;

    return {
      userId,
      gameId,
      accountId,
      worldId,
      assetId,
      customerId,
      asset: categoryId ? { categoryId } : undefined,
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
      occurredOn: new Date(`${input.occurredOn}T00:00:00Z`),
      description: input.description || null,
    };
  }

  private async resolveReferences(tx: Tx, userId: string, input: TransactionFields): Promise<References> {
    const game = await tx.game.findFirst({ where: { id: input.gameId, userId } });

    if (!game) {
      throw invalidReference("The game does not exist");
    }

    const account = await tx.account.findFirst({ where: { id: input.accountId, userId, gameId: game.id } });

    if (!account) {
      throw invalidReference("The account does not belong to the game");
    }

    const asset = await this.resolveAsset(tx, userId, game, input);
    const worldId = await this.resolveWorld(tx, userId, game.id, input.worldId, asset.isCurrency);
    const customerId = await this.resolveCustomer(tx, userId, input);

    return { gameId: game.id, accountId: account.id, assetId: asset.id, worldId, customerId };
  }

  private async resolveAsset(
    tx: Tx,
    userId: string,
    game: { id: string; currencyAssetId: string | null },
    input: TransactionFields,
  ) {
    const { newAsset } = input;

    if (newAsset) {
      const category = await tx.category.findFirst({ where: { id: newAsset.categoryId, userId } });

      if (!category) {
        throw invalidReference("The category does not exist");
      }

      const asset = await this.unique(() =>
        tx.asset.create({
          data: { userId, gameId: game.id, categoryId: category.id, name: newAsset.name },
        }),
      );

      return { id: asset.id, isCurrency: false };
    }

    const asset = await tx.asset.findFirst({ where: { id: input.assetId, userId, gameId: game.id } });

    if (!asset) {
      throw invalidReference("The asset does not belong to the game");
    }

    return { id: asset.id, isCurrency: game.currencyAssetId === asset.id };
  }

  private async resolveWorld(tx: Tx, userId: string, gameId: string, worldId: string | undefined, isCurrency: boolean) {
    if (isCurrency) {
      if (worldId) {
        throw invalidReference("A currency transaction does not take a world");
      }

      return null;
    }

    if (!worldId) {
      throw invalidReference("A world is required for this asset");
    }

    if (!(await tx.world.findFirst({ where: { id: worldId, userId, gameId }, select: { id: true } }))) {
      throw invalidReference("The world does not belong to the game");
    }

    return worldId;
  }

  private async resolveCustomer(tx: Tx, userId: string, input: TransactionFields): Promise<string | null> {
    const { newCustomer } = input;

    if (newCustomer) {
      const customer = await this.unique(() => tx.customer.create({ data: { userId, ...newCustomer } }));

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
      VALUES (${randomUUID()}, ${userId}, ${gameId}, ${accountId}, ${assetId}, ${worldId}::text)
      ON CONFLICT ("accountId", "assetId", "worldId") DO NOTHING
    `;

    const stock = await tx.stock.findFirstOrThrow({ where: { accountId, assetId, worldId } });

    return stock.id;
  }

  private async findOwned(tx: Tx, userId: string, id: string) {
    const row = await tx.transaction.findFirst({ where: { id, userId } });

    if (!row) {
      throw new AppError(404, "NOT_FOUND", "Resource not found");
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
    try {
      await rebuildFrom(tx, stockId, from);
    } catch (error) {
      if (!(error instanceof InsufficientBalanceError)) {
        throw error;
      }

      const sale = await tx.transaction.findUniqueOrThrow({
        where: { id: error.transactionId },
        select: { occurredOn: true },
      });

      throw new AppError(409, "INSUFFICIENT_BALANCE", "The change would leave a sale without enough balance", {
        transactionId: error.transactionId,
        occurredOn: sale.occurredOn.toISOString().slice(0, 10),
        available: toSafeInteger(error.available),
        requested: toSafeInteger(error.requested),
      });
    }
  }

  private async load(tx: Tx, id: string): Promise<TransactionDto> {
    return toTransactionDto(await tx.transaction.findUniqueOrThrow({ where: { id }, include: TRANSACTION_INCLUDE }));
  }

  private async unique<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new AppError(409, "DUPLICATE_NAME", "A record with this name already exists");
      }

      throw error;
    }
  }
}

function invalidReference(message: string): AppError {
  return new AppError(422, "INVALID_REFERENCE", message);
}
