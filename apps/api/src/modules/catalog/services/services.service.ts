import type { Prisma } from "@naji/database";
import type { CreateServiceInput, GameScopedQuery, UpdateServiceInput } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { inUse } from "../../../shared/http/app-error.js";
import { orNotFound } from "../../../shared/http/or-not-found.js";
import { uniqueName } from "../../../shared/prisma/unique-violation.js";
import { ReferenceCatalogService } from "../../reference/reference.service.js";
import { toService } from "../catalog.mapper.js";
import { ensureService } from "../first-use.js";
import { GamesService } from "../games/games.service.js";
import { ServiceCategoriesService } from "./categories/service-categories.service.js";
import { type NewService, ServicesRepository } from "./services.repository.js";

@Injectable()
export class ServicesService {
  constructor(
    @Inject(ServicesRepository) private readonly services: ServicesRepository,
    @Inject(GamesService) private readonly games: GamesService,
    @Inject(ServiceCategoriesService) private readonly categories: ServiceCategoriesService,
    @Inject(ReferenceCatalogService) private readonly reference: ReferenceCatalogService,
  ) {}

  async list(userId: string, { gameId }: GameScopedQuery) {
    const services = await this.services.list(userId, gameId);

    return services.map(toService);
  }

  async get(userId: string, id: string) {
    return toService(await this.find(userId, id));
  }

  async create(userId: string, input: CreateServiceInput) {
    if ("referenceId" in input) {
      const { gameId, serviceCategoryId } = input;

      if (serviceCategoryId) {
        await this.categories.requireInGame(userId, serviceCategoryId, gameId);
      }

      const id = await this.services.transact(async (tx) => {
        const scope = await this.games.firstUseScope(tx, userId, gameId);
        const entry = await this.reference.resolveService(tx, scope.referenceGameId, input, "referenceId");

        return ensureService(tx, scope, { ...entry, chosenCategoryId: serviceCategoryId });
      });

      return this.get(userId, id);
    }

    await this.games.requireGame(userId, input.gameId);

    const id = await uniqueName(() => this.services.transact((tx) => this.register(tx, userId, input)));

    return this.get(userId, id);
  }

  async register(tx: Prisma.TransactionClient, userId: string, input: NewService): Promise<string> {
    await this.categories.requireInGame(userId, input.serviceCategoryId, input.gameId, tx);

    const service = await this.services.create(tx, userId, input);

    return service.id;
  }

  async update(userId: string, id: string, input: UpdateServiceInput) {
    const service = await this.find(userId, id);

    if (input.serviceCategoryId) {
      await this.categories.requireInGame(userId, input.serviceCategoryId, service.gameId);
    }

    return toService(await uniqueName(() => this.services.update(userId, id, input)));
  }

  async delete(userId: string, id: string) {
    await this.find(userId, id);

    if (await this.services.hasTransactions(userId, id)) {
      throw inUse("The service has transactions");
    }

    await this.services.delete(userId, id);
  }

  private async find(userId: string, id: string) {
    return orNotFound(await this.services.find(userId, id));
  }
}
