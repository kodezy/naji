import {
  type CreateTransactionInput,
  type CustomerDeletionImpact,
  type Suggestion,
  type TransactionDto,
  type TransactionListQuery,
  type TransactionLocation,
  type TransactionLocationQuery,
  type TransactionPage,
  transactionSchema,
  type UpdateTransactionInput,
} from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { conflict, kindMismatch, notFound } from "../../shared/http/app-error.js";
import { orNotFound } from "../../shared/http/or-not-found.js";
import { idempotent } from "../../shared/idempotency/idempotency.js";
import { AssetTransactionsService } from "./assets/asset-transactions.service.js";
import { assetTrade, assetTrades } from "./assets/ledger/asset-trade.js";
import { TransactionMediaService } from "./media/transaction-media.service.js";
import { ServiceTransactionsService } from "./services/service-transactions.service.js";
import { toTransactionDto } from "./transaction.mapper.js";
import { type TransactionRemoval, TransactionsRepository, type Tx } from "./transactions.repository.js";

@Injectable()
export class TransactionsService {
  constructor(
    @Inject(TransactionsRepository) private readonly transactions: TransactionsRepository,
    @Inject(TransactionMediaService) private readonly media: TransactionMediaService,
    @Inject(ServiceTransactionsService) private readonly services: ServiceTransactionsService,
    @Inject(AssetTransactionsService) private readonly assets: AssetTransactionsService,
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
    return toTransactionDto(orNotFound(await this.transactions.find(userId, id)));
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

      return transactionSchema.parse(response);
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

  async removeMany(userId: string, ids: string[]): Promise<void> {
    const keys = await this.transactions.transact((tx) => this.removeRows(tx, userId, { ids }));

    await this.media.discard(keys);
  }

  removeForCustomer(tx: Tx, userId: string, customerId: string, impact: CustomerDeletionImpact): Promise<string[]> {
    return this.removeRows(tx, userId, { customerId }, impact);
  }

  lockStocksOfGame(tx: Tx, userId: string, gameId: string): Promise<void> {
    return this.transactions.lockStocksOfGame(tx, userId, gameId);
  }

  async removeForGame(tx: Tx, userId: string, gameId: string, expected: number): Promise<string[]> {
    const scope = { gameId };
    const rows = await this.transactions.findForRemoval(tx, userId, scope);

    await this.assets.lock(tx, userId, assetTrades(rows));
    await this.transactions.lockForRemoval(tx, userId, scope);

    if ((await this.transactions.findForRemoval(tx, userId, scope)).length !== expected) {
      throw conflict("The transactions changed. Review the deletion again");
    }

    const keys = await this.transactions.mediaKeys(tx, userId, scope);

    await this.transactions.removeMany(tx, userId, scope);
    await this.transactions.removeStocksOfGame(tx, userId, gameId);

    return keys;
  }

  async removeForUser(tx: Tx, userId: string): Promise<string[]> {
    const keys = await this.transactions.mediaKeysOfUser(tx, userId);

    await this.transactions.removeAll(tx, userId);

    return keys;
  }

  private async removeRows(tx: Tx, userId: string, scope: TransactionRemoval, impact?: CustomerDeletionImpact) {
    const rows = await this.transactions.findForRemoval(tx, userId, scope);

    if ("ids" in scope && rows.length !== scope.ids.length) {
      throw notFound();
    }

    await this.assets.lock(tx, userId, assetTrades(rows));
    await this.transactions.lockForRemoval(tx, userId, scope);

    const locked = await this.transactions.findForRemoval(tx, userId, scope);

    if (
      locked.length !== rows.length ||
      (impact &&
        (locked.length !== impact.transactions || new Set(locked.map(({ gameId }) => gameId)).size !== impact.games))
    ) {
      throw conflict("The transactions changed. Review the deletion again");
    }

    const keys = await this.transactions.mediaKeys(tx, userId, scope);

    await this.transactions.removeMany(tx, userId, scope);
    await this.assets.rebuild(tx, userId, assetTrades(locked));

    return keys;
  }

  private async findOwned(tx: Tx, userId: string, id: string) {
    return orNotFound(await this.transactions.findOwned(tx, userId, id));
  }
}
