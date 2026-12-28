import type { CreateAccountInput, GameScopedQuery, UpdateAccountInput } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { inUse } from "../../../shared/http/app-error.js";
import { orNotFound } from "../../../shared/http/or-not-found.js";
import { uniqueName } from "../../../shared/prisma/unique-violation.js";
import { toAccount } from "../catalog.mapper.js";
import { GamesService } from "../games/games.service.js";
import { AccountsRepository } from "./accounts.repository.js";

@Injectable()
export class AccountsService {
  constructor(
    @Inject(AccountsRepository) private readonly accounts: AccountsRepository,
    @Inject(GamesService) private readonly games: GamesService,
  ) {}

  async list(userId: string, { gameId }: GameScopedQuery) {
    const accounts = await this.accounts.list(userId, gameId);

    return accounts.map(toAccount);
  }

  async get(userId: string, id: string) {
    return toAccount(await this.find(userId, id));
  }

  async create(userId: string, input: CreateAccountInput) {
    await this.games.requireGame(userId, input.gameId);

    return toAccount(await uniqueName(() => this.accounts.create(userId, input)));
  }

  async update(userId: string, id: string, input: UpdateAccountInput) {
    await this.find(userId, id);

    return toAccount(await uniqueName(() => this.accounts.update(userId, id, input.name)));
  }

  async delete(userId: string, id: string) {
    await this.find(userId, id);

    if (await this.accounts.hasTransactions(userId, id)) {
      throw inUse("The account has transactions");
    }

    await this.accounts.delete(userId, id);
  }

  private async find(userId: string, id: string) {
    return orNotFound(await this.accounts.find(userId, id));
  }
}
