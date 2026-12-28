import type { CreateServerInput, GameScopedQuery, UpdateServerInput } from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { inUse } from "../../../shared/http/app-error.js";
import { orNotFound } from "../../../shared/http/or-not-found.js";
import { uniqueName } from "../../../shared/prisma/unique-violation.js";
import { ReferenceCatalogService } from "../../reference/reference.service.js";
import { toServer } from "../catalog.mapper.js";
import { ensureServer } from "../first-use.js";
import { GamesService } from "../games/games.service.js";
import { ServersRepository } from "./servers.repository.js";

@Injectable()
export class ServersService {
  constructor(
    @Inject(ServersRepository) private readonly servers: ServersRepository,
    @Inject(GamesService) private readonly games: GamesService,
    @Inject(ReferenceCatalogService) private readonly reference: ReferenceCatalogService,
  ) {}

  async list(userId: string, { gameId }: GameScopedQuery) {
    const servers = await this.servers.list(userId, gameId);

    return servers.map(toServer);
  }

  async get(userId: string, id: string) {
    return toServer(await this.find(userId, id));
  }

  async create(userId: string, input: CreateServerInput) {
    if ("referenceId" in input) {
      const id = await this.servers.transact(async (tx) => {
        const scope = await this.games.firstUseScope(tx, userId, input.gameId);
        const entry = await this.reference.resolveServer(tx, scope.referenceGameId, input, "referenceId");

        return ensureServer(tx, scope, entry);
      });

      return this.get(userId, id);
    }

    await this.games.requireGame(userId, input.gameId);

    return toServer(await uniqueName(() => this.servers.create(userId, input)));
  }

  async update(userId: string, id: string, input: UpdateServerInput) {
    await this.find(userId, id);

    return toServer(await uniqueName(() => this.servers.update(userId, id, input.name)));
  }

  async delete(userId: string, id: string) {
    await this.find(userId, id);

    if (await this.servers.hasTransactions(userId, id)) {
      throw inUse("The server has transactions");
    }

    await this.servers.delete(userId, id);
  }

  private async find(userId: string, id: string) {
    return orNotFound(await this.servers.find(userId, id));
  }
}
