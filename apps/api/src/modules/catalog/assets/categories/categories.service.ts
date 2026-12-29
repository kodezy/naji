import type { Prisma } from "@naji/database";
import type { CreateCategoryInput, GameScopedQuery, UpdateCategoryInput } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { inUse, invalidReference } from "../../../../shared/http/app-error.js";
import { orNotFound } from "../../../../shared/http/or-not-found.js";
import { uniqueName } from "../../../../shared/prisma/unique-violation.js";
import { toCategory } from "../../catalog.mapper.js";
import { GamesService } from "../../games/games.service.js";
import { CategoriesRepository } from "./categories.repository.js";

@Injectable()
export class CategoriesService {
  constructor(
    @Inject(CategoriesRepository) private readonly categories: CategoriesRepository,
    @Inject(GamesService) private readonly games: GamesService,
  ) {}

  async list(userId: string, { gameId }: GameScopedQuery) {
    const categories = await this.categories.list(userId, gameId);

    return categories.map(toCategory);
  }

  async get(userId: string, id: string) {
    return toCategory(await this.find(userId, id));
  }

  async create(userId: string, input: CreateCategoryInput) {
    await this.games.requireGame(userId, input.gameId);

    return toCategory(await uniqueName(() => this.categories.create(userId, input)));
  }

  async update(userId: string, id: string, input: UpdateCategoryInput) {
    await this.find(userId, id);

    return toCategory(await uniqueName(() => this.categories.update(userId, id, input)));
  }

  async delete(userId: string, id: string, moveTo?: string) {
    const { gameId } = await this.find(userId, id);

    if (moveTo) {
      await this.moveAndDelete(userId, id, moveTo, gameId);

      return;
    }

    if ((await this.categories.countAssets(userId, id)) > 0) {
      throw inUse("The category still has assets");
    }

    await this.categories.delete(userId, id);
  }

  async requireInGame(userId: string, id: string, gameId: string, db?: Prisma.TransactionClient) {
    if (!(await this.categories.inGame(userId, id, gameId, db))) {
      throw invalidReference("The category does not belong to this game");
    }
  }

  private async moveAndDelete(userId: string, id: string, moveTo: string, gameId: string) {
    if (moveTo === id) {
      throw invalidReference("A category cannot move its assets to itself", { field: "moveTo" });
    }

    await this.categories.transact(async (tx) => {
      await this.games.lock(tx, userId, gameId);

      if (!(await this.categories.inGame(userId, moveTo, gameId, tx))) {
        throw invalidReference("The destination category does not belong to this game", { field: "moveTo" });
      }

      await this.categories.moveAssetsAndDelete(tx, userId, id, moveTo);
    });
  }

  private async find(userId: string, id: string) {
    return orNotFound(await this.categories.find(userId, id));
  }
}
