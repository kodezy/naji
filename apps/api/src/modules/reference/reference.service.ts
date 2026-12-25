import type { Prisma } from "@naji/database";
import {
  categoryIconSchema,
  foldSearchText,
  type GameReferenceInput,
  type ReferenceGame,
  type ReferenceInput,
  type ReferenceItem,
  type ReferenceServer,
  type ReferenceService,
} from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { invalidReference, notFound } from "../../shared/http/app-error.js";
import { ReferenceRepository } from "./reference.repository.js";

type EntryRow = { id: string; name: string };
type CategoryRow = { id: string; name: string; icon: string };

export type KnownEntry = { referenceId: string; name: string };
export type KnownCategory = KnownEntry & { icon: string };
export type CategorizedEntry = KnownEntry & { category: KnownCategory };

export type TemplateEntry = KnownEntry & { categoryReferenceId: string };

export type GameTemplate = {
  categories: KnownCategory[];
  serviceTypes: KnownCategory[];
  currencies: TemplateEntry[];
  services: TemplateEntry[];
  servers: KnownEntry[];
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
      itemCount: game._count.items,
      serverCount: game._count.servers,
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

  async searchItems(gameId: string, typed: string): Promise<ReferenceItem[]> {
    const offered = await this.isOffered(gameId);
    const text = foldSearchText(typed);

    if (!offered || !text) {
      return [];
    }

    const rows = await this.reference.searchItems(gameId, text);

    return rows.map((row) => toEntry(row, { id: row.categoryId, name: row.categoryName, icon: row.categoryIcon }));
  }

  async offeredItems(gameId: string, typed: string): Promise<Prisma.Sql | null> {
    return (await this.isOffered(gameId)) ? this.reference.activeItems(gameId, foldSearchText(typed)) : null;
  }

  async listItemsById(gameId: string, ids: string[]): Promise<ReferenceItem[]> {
    const items = await this.reference.listItemsById(gameId, ids);

    return items.map((item) => toEntry(item, item.category));
  }

  async gameTemplate({ gameId }: GameReferenceInput): Promise<GameTemplate> {
    const template = await this.reference.findGameTemplate(gameId);

    if (!template) {
      throw invalidReference("The known game is not available", { field: "reference.gameId" });
    }

    return {
      categories: template.categories.filter(({ kind }) => kind === "ASSET").map(toKnownCategory),
      serviceTypes: template.categories.filter(({ kind }) => kind === "SERVICE").map(toKnownCategory),
      currencies: template.items.map((item) => toTemplateEntry(item)),
      services: template.services.map((service) => toTemplateEntry(service)),
      servers: template.servers.map(({ id, name }) => ({ referenceId: id, name })),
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

  async resolveItem(
    tx: Prisma.TransactionClient,
    gameId: string | null,
    { referenceId }: ReferenceInput,
    field: string,
  ): Promise<CategorizedEntry> {
    const item = inKnownGame(gameId && (await this.reference.findItem(tx, gameId, referenceId)), field);

    return toCategorized(item, item.category);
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
    const game = await this.reference.findGame(gameId);

    if (!game) {
      throw notFound();
    }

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

function toTemplateEntry(entry: EntryRow & { categoryId: string }): TemplateEntry {
  return { referenceId: entry.id, name: entry.name, categoryReferenceId: entry.categoryId };
}

function toKnownCategory({ id, name, icon }: CategoryRow): KnownCategory {
  return { referenceId: id, name, icon };
}
