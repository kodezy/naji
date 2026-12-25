import {
  categoryIconSchema,
  foldSearchText,
  type ReferenceGame,
  type ReferenceItem,
  type ReferenceServer,
  type ReferenceService,
  referenceSourceSchema,
} from "@naji/schemas";
import { Inject, Injectable } from "@nestjs/common";

import { notFound } from "../../shared/http/app-error.js";
import { ReferenceRepository } from "./reference.repository.js";

type EntryRow = { id: string; name: string; namePt: string | null };
type CategoryRow = { id: string; name: string; icon: string };

@Injectable()
export class ReferenceCatalogService {
  constructor(@Inject(ReferenceRepository) private readonly reference: ReferenceRepository) {}

  async listGames(): Promise<ReferenceGame[]> {
    const games = await this.reference.listGames();

    return games.map((game) => ({
      id: game.id,
      slug: game.slug,
      names: toNames(game),
      sources: referenceSourceSchema.array().parse(game.sources),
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

function toNames({ name, namePt }: { name: string; namePt: string | null }) {
  return { "en-US": name, "pt-BR": namePt };
}
