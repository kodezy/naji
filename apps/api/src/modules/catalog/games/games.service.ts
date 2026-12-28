import type { Prisma } from "@naji/database";
import type { CreateGameInput, DeleteGameWithRecordsInput, GameDeletionImpact, UpdateGameInput } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { conflict, inUse, notFound } from "../../../shared/http/app-error.js";
import { orNotFound } from "../../../shared/http/or-not-found.js";
import { uniqueName } from "../../../shared/prisma/unique-violation.js";
import { ReferenceCatalogService } from "../../reference/reference.service.js";
import { TransactionMediaService } from "../../transactions/media/transaction-media.service.js";
import { TransactionsService } from "../../transactions/transactions.service.js";
import { toGame } from "../catalog.mapper.js";
import type { FirstUseScope } from "../first-use.js";
import { GamesRepository } from "./games.repository.js";

const DEFAULT_CATEGORIES = [
  { name: "Item", icon: "package" },
  { name: "Character", icon: "user-round" },
  { name: "Currency", icon: "coins" },
] as const;

const DEFAULT_SERVICE_CATEGORIES = [
  { name: "Level", icon: "trending-up" },
  { name: "Quest", icon: "scroll-text" },
  { name: "Skill", icon: "wand-sparkles" },
  { name: "Intermediary", icon: "handshake" },
] as const;

const DEFAULT_CONTENTS = { categories: DEFAULT_CATEGORIES, serviceCategories: DEFAULT_SERVICE_CATEGORIES };

@Injectable()
export class GamesService {
  constructor(
    @Inject(GamesRepository) private readonly games: GamesRepository,
    @Inject(ReferenceCatalogService) private readonly reference: ReferenceCatalogService,
    @Inject(TransactionsService) private readonly transactions: TransactionsService,
    @Inject(TransactionMediaService) private readonly media: TransactionMediaService,
  ) {}

  async list(userId: string) {
    const games = await this.games.list(userId);

    return games.map(toGame);
  }

  async get(userId: string, id: string) {
    return toGame(await this.find(userId, id));
  }

  async create(userId: string, { name, reference }: CreateGameInput) {
    const contents = reference
      ? { referenceId: reference.gameId, ...(await this.reference.gameTemplate(reference)) }
      : DEFAULT_CONTENTS;

    return toGame(await uniqueName(() => this.games.create(userId, { name, ...contents })));
  }

  async update(userId: string, id: string, input: UpdateGameInput) {
    await this.find(userId, id);

    return toGame(await uniqueName(() => this.games.update(userId, id, input.name)));
  }

  async delete(userId: string, id: string) {
    await this.find(userId, id);

    if (Object.values(await this.games.contents(userId, id)).some((count) => count > 0)) {
      throw inUse("The game still has accounts, servers, assets, services, or transactions");
    }

    await this.games.delete(userId, id);
  }

  async deletionImpact(userId: string, id: string): Promise<GameDeletionImpact> {
    await this.find(userId, id);

    return this.games.contents(userId, id);
  }

  async deleteWithRecords(userId: string, id: string, { name, ...impact }: DeleteGameWithRecordsInput) {
    const keys = await this.games.transact(async (tx) => {
      await this.transactions.lockStocksOfGame(tx, userId, id);

      const game = orNotFound(await this.games.lock(tx, userId, id));

      if (game.name !== name) {
        throw conflict("The game name changed. Open the dialog again to confirm the current name");
      }

      const current = await this.games.contents(userId, id, tx);

      if (Object.entries(current).some(([kind, count]) => impact[kind as keyof GameDeletionImpact] !== count)) {
        throw conflict("The game records changed. Review the deletion again");
      }

      const keys = await this.transactions.removeForGame(tx, userId, id, current.transactions);

      await this.games.deleteWithContents(tx, userId, id);

      return keys;
    });

    await this.media.discard(keys);
  }

  async requireGame(userId: string, id: string) {
    if (!(await this.games.exists(userId, id))) {
      throw notFound();
    }
  }

  async firstUseScope(tx: Prisma.TransactionClient, userId: string, gameId: string): Promise<FirstUseScope> {
    const game = orNotFound(await this.games.find(userId, gameId, tx));

    return { userId, gameId, referenceGameId: game.referenceId };
  }

  private async find(userId: string, id: string) {
    return orNotFound(await this.games.find(userId, id));
  }
}
