import type { Prisma } from "@naji/database";
import type { CreateServiceCategoryInput, GameScopedQuery, UpdateServiceCategoryInput } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { inUse, invalidReference } from "../../../../shared/http/app-error.js";
import { orNotFound } from "../../../../shared/http/or-not-found.js";
import { uniqueName } from "../../../../shared/prisma/unique-violation.js";
import { toServiceCategory } from "../../catalog.mapper.js";
import { GamesService } from "../../games/games.service.js";
import { ServiceCategoriesRepository } from "./service-categories.repository.js";

@Injectable()
export class ServiceCategoriesService {
  constructor(
    @Inject(ServiceCategoriesRepository) private readonly serviceCategories: ServiceCategoriesRepository,
    @Inject(GamesService) private readonly games: GamesService,
  ) {}

  async list(userId: string, { gameId }: GameScopedQuery) {
    const serviceCategories = await this.serviceCategories.list(userId, gameId);

    return serviceCategories.map(toServiceCategory);
  }

  async get(userId: string, id: string) {
    return toServiceCategory(await this.find(userId, id));
  }

  async create(userId: string, input: CreateServiceCategoryInput) {
    await this.games.requireGame(userId, input.gameId);

    return toServiceCategory(await uniqueName(() => this.serviceCategories.create(userId, input)));
  }

  async update(userId: string, id: string, input: UpdateServiceCategoryInput) {
    await this.find(userId, id);

    return toServiceCategory(await uniqueName(() => this.serviceCategories.update(userId, id, input)));
  }

  async delete(userId: string, id: string, moveTo?: string) {
    const { gameId } = await this.find(userId, id);

    if (moveTo) {
      await this.moveAndDelete(userId, id, moveTo, gameId);

      return;
    }

    if ((await this.serviceCategories.countServices(userId, id)) > 0) {
      throw inUse("The service category still has services");
    }

    await this.serviceCategories.delete(userId, id);
  }

  async requireInGame(userId: string, id: string, gameId: string, db?: Prisma.TransactionClient) {
    if (!(await this.serviceCategories.inGame(userId, id, gameId, db))) {
      throw invalidReference("The service category does not belong to this game", {
        field: "serviceCategoryId",
      });
    }
  }

  private async moveAndDelete(userId: string, id: string, moveTo: string, gameId: string) {
    if (moveTo === id) {
      throw invalidReference("A service category cannot move its services to itself", { field: "moveTo" });
    }

    await this.serviceCategories.transact(async (tx) => {
      await this.games.lock(tx, userId, gameId);

      if (!(await this.serviceCategories.inGame(userId, moveTo, gameId, tx))) {
        throw invalidReference("The destination service category does not belong to this game", { field: "moveTo" });
      }

      await this.serviceCategories.moveServicesAndDelete(tx, userId, id, moveTo);
    });
  }

  private async find(userId: string, id: string) {
    return orNotFound(await this.serviceCategories.find(userId, id));
  }
}
