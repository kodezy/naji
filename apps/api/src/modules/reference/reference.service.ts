import type { Prisma } from "@naji/database";
import {
  categoryIconSchema,
  foldSearchText,
  type GameReferenceInput,
  REFERENCE_PAGE_SIZE,
  type ReferenceAssetPage,
  type ReferenceAssetsQuery,
  type ReferenceGame,
  type ReferenceInput,
  type ReferenceServer,
  type ReferenceService,
} from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { invalidReference } from "../../shared/http/app-error.js";
import { orNotFound } from "../../shared/http/or-not-found.js";
import { ReferenceRepository } from "./reference.repository.js";

type EntryRow = { id: string; name: string };
type CategoryRow = { id: string; name: string; icon: string };

export type KnownEntry = { referenceId: string; name: string };
export type KnownCategory = KnownEntry & { icon: string };
export type CategorizedEntry = KnownEntry & { category: KnownCategory };

export type GameTemplate = {
  categories: KnownCategory[];
  serviceCategories: KnownCategory[];
};

@Injectable()
export class ReferenceCatalogService {
  constructor(@Inject(ReferenceRepository) private readonly reference: ReferenceRepository) {}

  async listGames(): Promise<ReferenceGame[]> {
    const games = await this.reference.listGames();

    return games.map((game) => ({
      id: game.id,
      slug: game.slug,
      name: game.name,
    }));
  }

  async listServers(gameId: string): Promise<ReferenceServer[]> {
    if (!(await this.isOffered(gameId))) {
      return [];
    }

    return this.reference.listServers(gameId);
  }

  async listServices(gameId: string): Promise<ReferenceService[]> {
    if (!(await this.isOffered(gameId))) {
      return [];
    }

    const services = await this.reference.listServices(gameId);

    return services.map((service) => toEntry(service, service.category));
  }

  async searchAssets(gameId: string, { q, page }: ReferenceAssetsQuery): Promise<ReferenceAssetPage> {
    const offered = await this.isOffered(gameId);
    const text = q === undefined ? undefined : foldSearchText(q);

    if (!offered || text === "") {
      return { items: [], nextPage: null };
    }

    const rows = await this.reference.searchAssets(gameId, text, page);
    const items = rows
      .slice(0, REFERENCE_PAGE_SIZE)
      .map((row) => toEntry(row, { id: row.categoryId, name: row.categoryName, icon: row.categoryIcon }));

    return { items, nextPage: rows.length > REFERENCE_PAGE_SIZE ? page + 1 : null };
  }

  async gameTemplate({ gameId }: GameReferenceInput): Promise<GameTemplate> {
    const template = await this.reference.findGameTemplate(gameId);

    if (!template) {
      throw invalidReference("The known game is not available", { field: "reference.gameId" });
    }

    return {
      categories: template.categories.filter(({ kind }) => kind === "ASSET").map(toKnownCategory),
      serviceCategories: template.categories.filter(({ kind }) => kind === "SERVICE").map(toKnownCategory),
    };
  }

  async resolveServer(
    tx: Prisma.TransactionClient,
    gameId: string | null,
    { referenceId }: ReferenceInput,
    field: string,
  ): Promise<KnownEntry> {
    const { id, name } = inKnownGame(gameId && (await this.reference.findServer(tx, gameId, referenceId)), field);

    return { referenceId: id, name };
  }

  async resolveAsset(
    tx: Prisma.TransactionClient,
    gameId: string | null,
    { referenceId }: ReferenceInput,
    field: string,
  ): Promise<CategorizedEntry> {
    const asset = inKnownGame(gameId && (await this.reference.findAsset(tx, gameId, referenceId)), field);

    return toCategorized(asset, asset.category);
  }

  async resolveService(
    tx: Prisma.TransactionClient,
    gameId: string | null,
    { referenceId }: ReferenceInput,
    field: string,
  ): Promise<CategorizedEntry> {
    const service = inKnownGame(gameId && (await this.reference.findService(tx, gameId, referenceId)), field);

    return toCategorized(service, service.category);
  }

  private async isOffered(gameId: string): Promise<boolean> {
    const game = orNotFound(await this.reference.findGame(gameId));

    return game.active && game.loadedAt !== null;
  }
}

function toEntry(row: EntryRow, { id, name, icon }: CategoryRow) {
  return { id: row.id, name: row.name, category: { id, name, icon: categoryIconSchema.parse(icon) } };
}

function inKnownGame<T extends object>(entry: T | null | "", field: string): T {
  if (!entry) {
    throw invalidReference("The entry does not belong to the known game", { field });
  }

  return entry;
}

function toCategorized(entry: EntryRow, category: CategoryRow): CategorizedEntry {
  return { referenceId: entry.id, name: entry.name, category: toKnownCategory(category) };
}

function toKnownCategory({ id, name, icon }: CategoryRow): KnownCategory {
  return { referenceId: id, name, icon };
}
