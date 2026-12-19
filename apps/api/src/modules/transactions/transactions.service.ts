import {
  type CreateTransactionInput,
  type Suggestion,
  storedTransactionSchema,
  type TransactionDto,
  type TransactionListQuery,
  type TransactionLocation,
  type TransactionLocationQuery,
  type TransactionPage,
  type UpdateTransactionInput,
} from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { kindMismatch, notFound } from "../../shared/http/app-error.js";
import { idempotent } from "../../shared/idempotency/idempotency.js";
import { AssetsService } from "./assets/assets.service.js";
import { assetTrade, assetTrades } from "./assets/ledger/asset-trade.js";
import { TransactionMediaService } from "./media/media.service.js";
import { ServicesService } from "./services/services.service.js";
import { toTransactionDto } from "./transaction.mapper.js";
import { TransactionsRepository, type Tx } from "./transactions.repository.js";

@Injectable()
export class TransactionsService {
  constructor(
    @Inject(TransactionsRepository) private readonly transactions: TransactionsRepository,
    @Inject(TransactionMediaService) private readonly media: TransactionMediaService,
    @Inject(ServicesService) private readonly services: ServicesService,
    @Inject(AssetsService) private readonly assets: AssetsService,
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
          : await idempotent(tx, { userId, key, body: input }, () => this.assets.create(tx, userId, input));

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

      return this.assets.update(tx, userId, assetTrade(existing), input);
    });
  }

  async remove(userId: string, id: string): Promise<void> {
    const keys = await this.transactions.transact(async (tx) => {
      const existing = await this.findOwned(tx, userId, id);
      const trades = assetTrades([existing]);
      const keys = await this.transactions.mediaKeys(tx, [id]);

      await this.assets.lock(tx, trades);
      await this.transactions.remove(tx, id);
      await this.assets.rebuild(tx, trades);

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

      const trades = assetTrades(rows);

      await this.assets.lock(tx, trades);

      const keys = await this.transactions.mediaKeys(tx, ids);

      await this.transactions.removeMany(tx, userId, ids);
      await this.assets.rebuild(tx, trades);

      return keys;
    });

    await this.media.discard(keys);
  }

  private async findOwned(tx: Tx, userId: string, id: string) {
    const row = await this.transactions.findOwned(tx, userId, id);

    if (!row) {
      throw notFound();
    }

    return row;
  }
}
