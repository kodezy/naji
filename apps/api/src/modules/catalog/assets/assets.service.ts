import type { AssetsQuery, CreateAssetInput, UpdateAssetInput } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { inUse } from "../../../shared/http/app-error.js";
import { orNotFound } from "../../../shared/http/or-not-found.js";
import { uniqueName } from "../../../shared/prisma/unique-violation.js";
import { ReferenceCatalogService } from "../../reference/reference.service.js";
import { toAsset } from "../catalog.mapper.js";
import { ensureAsset } from "../first-use.js";
import { GamesService } from "../games/games.service.js";
import { AssetsRepository } from "./assets.repository.js";
import { CategoriesService } from "./categories/categories.service.js";

@Injectable()
export class AssetsService {
  constructor(
    @Inject(AssetsRepository) private readonly assets: AssetsRepository,
    @Inject(GamesService) private readonly games: GamesService,
    @Inject(CategoriesService) private readonly categories: CategoriesService,
    @Inject(ReferenceCatalogService) private readonly reference: ReferenceCatalogService,
  ) {}

  async list(userId: string, { gameId, q }: AssetsQuery) {
    const assets = await this.assets.list(userId, gameId, q);

    return assets.map(toAsset);
  }

  async get(userId: string, id: string) {
    return toAsset(await this.find(userId, id));
  }

  async create(userId: string, input: CreateAssetInput) {
    if ("referenceId" in input) {
      const { gameId, categoryId } = input;

      if (categoryId) {
        await this.categories.requireInGame(userId, categoryId, gameId);
      }

      const id = await this.assets.transact(async (tx) => {
        const scope = await this.games.firstUseScope(tx, userId, gameId);
        const entry = await this.reference.resolveAsset(tx, scope.referenceGameId, input, "referenceId");

        return ensureAsset(tx, scope, { ...entry, chosenCategoryId: categoryId });
      });

      return this.get(userId, id);
    }

    await this.games.requireGame(userId, input.gameId);
    await this.categories.requireInGame(userId, input.categoryId, input.gameId);

    return toAsset(await uniqueName(() => this.assets.create(userId, input)));
  }

  async update(userId: string, id: string, input: UpdateAssetInput) {
    const asset = await this.find(userId, id);

    if (input.categoryId) {
      await this.categories.requireInGame(userId, input.categoryId, asset.gameId);
    }

    return toAsset(await uniqueName(() => this.assets.update(userId, id, input)));
  }

  async delete(userId: string, id: string) {
    await this.find(userId, id);

    if (await this.assets.hasTransactions(userId, id)) {
      throw inUse("The asset has transactions");
    }

    await this.assets.delete(userId, id);
  }

  private async find(userId: string, id: string) {
    return orNotFound(await this.assets.find(userId, id));
  }
}
