import {
  type CreateAssetTransactionInput,
  type CreateTransactionInput,
  type Suggestion,
  storedTransactionSchema,
  type TransactionDto,
  type TransactionListQuery,
  type TransactionLocation,
  type TransactionLocationQuery,
  type TransactionPage,
  type UpdateAssetTransactionInput,
  type UpdateTransactionInput,
} from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { fromIsoDateTime } from "../../shared/date/iso-date.js";
import { conflict, invalidReference, kindMismatch, notFound } from "../../shared/http/app-error.js";
import { idempotent } from "../../shared/idempotency/idempotency.js";
import { uniqueName } from "../../shared/prisma/unique-violation.js";
import { assetTrade } from "./ledger/asset-trade.js";
import { isBefore, lockStocks, type Position, rebuildFrom } from "./ledger/writer.js";
import { TransactionMediaService } from "./media/media.service.js";
import { ServiceRecordService } from "./service-record/service-record.service.js";
import { toTransactionDto } from "./transaction.mapper.js";
import { type StockIdentity, type TransactionRow, TransactionsRepository, type Tx } from "./transactions.repository.js";

type References = StockIdentity & { customerId: string | null };

type TransactionFields = Pick<
  CreateAssetTransactionInput,
  "gameId" | "accountId" | "serverId" | "type" | "quantity" | "total" | "occurredOn" | "description"
> & {
  assetId?: string;
  newAsset?: CreateAssetTransactionInput["newAsset"];
  customerId?: string;
  newCustomer?: CreateAssetTransactionInput["newCustomer"];
};

@Injectable()
export class TransactionsService {
  constructor(
    @Inject(TransactionsRepository) private readonly transactions: TransactionsRepository,
    @Inject(TransactionMediaService) private readonly media: TransactionMediaService,
    @Inject(ServiceRecordService) private readonly services: ServiceRecordService,
  ) {}

  async list(userId: string, query: TransactionListQuery): Promise<TransactionPage> {
    const { page, pageSize } = query;
    const { rows, total } = await this.transactions.page(userId, query);

    return { items: rows.map(toTransactionDto), page, pageSize, total };
  }

  async location(userId: string, id: string, query: TransactionLocationQuery): Promise<TransactionLocation> {
    const preceding = await this.transactions.precedingCount(userId, id, query);

    if (preceding === null) {
      throw notFound();
    }

    return { page: Math.floor(preceding / query.pageSize) + 1 };
  }

  async get(userId: string, id: string): Promise<TransactionDto> {
    const row = await this.transactions.find(userId, id);

    if (!row) {
      throw notFound();
    }

    return toTransactionDto(row);
  }

  async suggestion(userId: string): Promise<Suggestion> {
    return this.transactions.latestPlace(userId);
  }

  create(userId: string, key: string, input: CreateTransactionInput): Promise<TransactionDto> {
    return this.transactions.transact(async (tx) => {
      const response =
        input.recordKind === "SERVICE"
          ? await idempotent(tx, { userId, key, body: input }, () => this.services.create(tx, userId, input))
          : await idempotent(tx, { userId, key, body: input }, () => this.createAsset(tx, userId, input));

      return storedTransactionSchema.parse(response);
    });
  }

  update(userId: string, id: string, input: UpdateTransactionInput): Promise<TransactionDto> {
    return this.transactions.transact(async (tx) => {
      const existing = await this.findOwned(tx, userId, id);

      if ((input.recordKind ?? "ASSET") !== existing.recordKind) {
        throw kindMismatch();
      }

      if (input.recordKind === "SERVICE") {
        return this.services.update(tx, userId, id, input);
      }

      return this.updateAsset(tx, userId, assetTrade(existing), input);
    });
  }

  async remove(userId: string, id: string): Promise<void> {
    const keys = await this.transactions.transact(async (tx) => {
      const existing = await this.findOwned(tx, userId, id);
      const keys = await this.transactions.mediaKeys(tx, [id]);

      if (existing.recordKind === "SERVICE") {
        await this.transactions.remove(tx, id);

        return keys;
      }

      const trade = assetTrade(existing);

      await lockStocks(tx, [trade.stockId]);
      await this.requireUnchanged(tx, trade);
      await this.transactions.remove(tx, id);
      await rebuildFrom(tx, trade.stockId, { occurredOn: trade.occurredOn, sequence: trade.sequence });

      return keys;
    });

    await this.media.discard(keys);
  }

  async removeMany(userId: string, ids: string[]): Promise<void> {
    const keys = await this.transactions.transact(async (tx) => {
      const rows = await this.transactions.findManyOwned(tx, userId, ids);

      if (rows.length !== ids.length) {
        throw notFound();
      }

      const trades = rows.filter(({ recordKind }) => recordKind === "ASSET").map(assetTrade);

      await lockStocks(
        tx,
        trades.map(({ stockId }) => stockId),
      );

      const stockOf = await this.transactions.currentStockIds(
        tx,
        trades.map(({ id }) => id),
      );

      if (trades.some(({ id, stockId }) => stockOf.get(id) !== stockId)) {
        throw conflict("A transaction changed while it was being deleted; try again");
      }

      const keys = await this.transactions.mediaKeys(tx, ids);

      await this.transactions.removeMany(tx, userId, ids);

      for (const [stockId, from] of earliestByStock(trades)) {
        await rebuildFrom(tx, stockId, from);
      }

      return keys;
    });

    await this.media.discard(keys);
  }

  private async createAsset(tx: Tx, userId: string, input: CreateAssetTransactionInput): Promise<TransactionDto> {
    const references = await this.resolveReferences(tx, userId, input);
    const stockId = await this.transactions.ensureStock(tx, userId, references);

    await lockStocks(tx, [stockId]);

    const row = await this.transactions.create(tx, userId, stockId, this.rowData(input, references));

    await rebuildFrom(tx, stockId, { occurredOn: row.occurredOn, sequence: row.sequence });

    return toTransactionDto(await this.transactions.load(tx, row.id));
  }

  private async updateAsset(
    tx: Tx,
    userId: string,
    existing: ReturnType<typeof assetTrade<TransactionStored>>,
    input: UpdateAssetTransactionInput,
  ): Promise<TransactionDto> {
    const { id } = existing;
    const references = await this.resolveReferences(tx, userId, input);
    const targetStockId = await this.transactions.ensureStock(tx, userId, references);

    await lockStocks(tx, [existing.stockId, targetStockId]);
    await this.requireUnchanged(tx, existing);

    const row = await this.transactions.update(tx, id, targetStockId, this.rowData(input, references));
    const oldPosition = { occurredOn: existing.occurredOn, sequence: existing.sequence };
    const newPosition = { occurredOn: row.occurredOn, sequence: row.sequence };

    if (existing.stockId === targetStockId) {
      await rebuildFrom(tx, targetStockId, isBefore(newPosition, oldPosition) ? newPosition : oldPosition);
    } else {
      await rebuildFrom(tx, existing.stockId, oldPosition);
      await rebuildFrom(tx, targetStockId, newPosition);
    }

    return toTransactionDto(await this.transactions.load(tx, id));
  }

  private rowData(input: TransactionFields, references: References): TransactionRow {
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
    const game = await this.transactions.findGame(tx, userId, input.gameId);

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
      const category = await this.transactions.findCategory(tx, userId, gameId, newAsset.categoryId);

      if (!category) {
        throw invalidReference("The category does not belong to this game");
      }

      const asset = await uniqueName(
        () => this.transactions.createAsset(tx, userId, gameId, category.id, newAsset.name),
        undefined,
        { field: "assetId" },
      );

      return asset.id;
    }

    const asset = await this.transactions.findAsset(tx, userId, gameId, input.assetId);

    if (!asset) {
      throw invalidReference("The asset does not belong to the game");
    }

    return asset.id;
  }

  private async resolveAccount(tx: Tx, userId: string, gameId: string, accountId: string | undefined) {
    if (!accountId) {
      return null;
    }

    if (!(await this.transactions.accountInGame(tx, userId, gameId, accountId))) {
      throw invalidReference("The account does not belong to the game");
    }

    return accountId;
  }

  private async resolveServer(tx: Tx, userId: string, gameId: string, serverId: string | undefined) {
    if (!serverId) {
      return null;
    }

    if (!(await this.transactions.serverInGame(tx, userId, gameId, serverId))) {
      throw invalidReference("The server does not belong to the game");
    }

    return serverId;
  }

  private async resolveCustomer(tx: Tx, userId: string, input: TransactionFields): Promise<string | null> {
    const { newCustomer } = input;

    if (newCustomer) {
      const customer = await uniqueName(() => this.transactions.createCustomer(tx, userId, newCustomer));

      return customer.id;
    }

    if (!input.customerId) {
      return null;
    }

    if (!(await this.transactions.customerExists(tx, userId, input.customerId))) {
      throw invalidReference("The customer does not exist");
    }

    return input.customerId;
  }

  private async findOwned(tx: Tx, userId: string, id: string) {
    const row = await this.transactions.findOwned(tx, userId, id);

    if (!row) {
      throw notFound();
    }

    return row;
  }

  private async requireUnchanged(tx: Tx, existing: { id: string; stockId: string }) {
    if ((await this.transactions.currentStockId(tx, existing.id)) !== existing.stockId) {
      throw conflict("The transaction changed while it was being edited; try again");
    }
  }
}

type TransactionStored = NonNullable<Awaited<ReturnType<TransactionsRepository["findOwned"]>>>;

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
