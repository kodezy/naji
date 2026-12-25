import type { Prisma } from "@naji/database";
import {
  categoryIconSchema,
  foldSearchText,
  type GameReferenceInput,
  type ReferenceGame,
  type ReferenceInput,
  type ReferenceItem,
  type ReferenceLocale,
  type ReferenceServer,
  type ReferenceService,
} from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { invalidReference, notFound } from "../../shared/http/app-error.js";
import { type NamedKind, ReferenceRepository } from "./reference.repository.js";

type EntryRow = { id: string; name: string; namePt: string | null };
type CategoryRow = { id: string; name: string; icon: string };

export type LinkedEntry = { referenceId: string; name: string };
export type LinkedCategory = LinkedEntry & { icon: string };
export type CategorizedEntry = LinkedEntry & { category: LinkedCategory };

export type TemplateEntry = LinkedEntry & { categoryReferenceId: string };

export type GameTemplate = {
  categories: LinkedCategory[];
  serviceTypes: LinkedCategory[];
  currencies: TemplateEntry[];
  services: TemplateEntry[];
  servers: LinkedEntry[];
};

@Injectable()
export class ReferenceCatalogService {
  constructor(@Inject(ReferenceRepository) private readonly reference: ReferenceRepository) {}

  async listGames(): Promise<ReferenceGame[]> {
    const games = await this.reference.listGames();

    return games.map((game) => ({
      id: game.id,
      slug: game.slug,
      names: toNames(game),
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

  async gameTemplate({ gameId, locale }: GameReferenceInput): Promise<GameTemplate> {
    const template = await this.reference.findGameTemplate(gameId);

    if (!template) {
      throw invalidReference("The known game is not available", { field: "reference.gameId" });
    }

    return {
      categories: template.categories.filter(({ kind }) => kind === "ASSET").map(toLinkedCategory),
      serviceTypes: template.categories.filter(({ kind }) => kind === "SERVICE").map(toLinkedCategory),
      currencies: template.items.map((item) => toTemplateEntry(item, locale)),
      services: template.services.map((service) => toTemplateEntry(service, locale)),
      servers: template.servers.map(({ id, name }) => ({ referenceId: id, name })),
    };
  }

  async requireOffered(gameId: string, field: string): Promise<void> {
    const game = await this.reference.findGame(gameId);

    if (!game?.active || !game.loadedAt) {
      throw invalidReference("The known game is not available", { field });
    }
  }

  async matchNames(
    tx: Prisma.TransactionClient,
    gameId: string,
    kind: NamedKind,
    names: string[],
  ): Promise<Map<string, string>> {
    const matches = await this.reference.findByNames(tx, gameId, kind, names);
    const entriesPerName = Map.groupBy(matches, ({ name }) => name);
    const namesPerEntry = Map.groupBy(matches, ({ referenceId }) => referenceId);

    return new Map(
      matches
        .filter(
          ({ name, referenceId }) =>
            entriesPerName.get(name)?.length === 1 && namesPerEntry.get(referenceId)?.length === 1,
        )
        .map(({ name, referenceId }) => [name, referenceId]),
    );
  }

  async resolveServer(
    tx: Prisma.TransactionClient,
    gameId: string | null,
    { referenceId }: ReferenceInput,
    field: string,
  ): Promise<LinkedEntry> {
    const { id, name } = inKnownGame(gameId && (await this.reference.findServer(tx, gameId, referenceId)), field);

    return { referenceId: id, name };
  }

  async resolveItem(
    tx: Prisma.TransactionClient,
    gameId: string | null,
    { referenceId, locale }: ReferenceInput,
    field: string,
  ): Promise<CategorizedEntry> {
    const item = inKnownGame(gameId && (await this.reference.findItem(tx, gameId, referenceId)), field);

    return toCategorized(item, item.category, locale);
  }

  async resolveService(
    tx: Prisma.TransactionClient,
    gameId: string | null,
    { referenceId, locale }: ReferenceInput,
    field: string,
  ): Promise<CategorizedEntry> {
    const service = inKnownGame(gameId && (await this.reference.findService(tx, gameId, referenceId)), field);

    return toCategorized(service, service.category, locale);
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
  return { id: row.id, names: toNames(row), category: { id, name, icon: categoryIconSchema.parse(icon) } };
}

function inKnownGame<T extends object>(entry: T | null | "", field: string): T {
  if (!entry) {
    throw invalidReference("The entry does not belong to the known game", { field });
  }

  return entry;
}

function toCategorized(entry: EntryRow, category: CategoryRow, locale: ReferenceLocale): CategorizedEntry {
  return { referenceId: entry.id, name: nameIn(entry, locale), category: toLinkedCategory(category) };
}

function toTemplateEntry(entry: EntryRow & { categoryId: string }, locale: ReferenceLocale): TemplateEntry {
  return { referenceId: entry.id, name: nameIn(entry, locale), categoryReferenceId: entry.categoryId };
}

function toLinkedCategory({ id, name, icon }: CategoryRow): LinkedCategory {
  return { referenceId: id, name, icon };
}

function nameIn({ name, namePt }: { name: string; namePt: string | null }, locale: ReferenceLocale): string {
  return locale === "pt-BR" ? (namePt ?? name) : name;
}

function toNames({ name, namePt }: { name: string; namePt: string | null }) {
  return { "en-US": name, "pt-BR": namePt };
}
