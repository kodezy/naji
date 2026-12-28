import {
  type CatalogItem,
  type CatalogKind,
  type CreateCatalogItemInput,
  catalogItemSchema,
  createCatalogItemInputSchema,
  getCatalogItemInputSchema,
  itemsOf,
  listCatalogInputSchema,
  removedSchema,
  type UpdateCatalogItemInput,
  updateCatalogItemInputSchema,
} from "@naji/schemas";

import type { AccountsService } from "../../catalog/accounts/accounts.service.js";
import type { AssetsService } from "../../catalog/assets/assets.service.js";
import type { CategoriesService } from "../../catalog/assets/categories/categories.service.js";
import type { GamesService } from "../../catalog/games/games.service.js";
import type { ServersService } from "../../catalog/servers/servers.service.js";
import type { ServiceCategoriesService } from "../../catalog/services/categories/service-categories.service.js";
import type { ServicesService } from "../../catalog/services/services.service.js";
import { defineTool, type RegisteredTool } from "./tool.js";

type CatalogServices = {
  games: GamesService;
  accounts: AccountsService;
  servers: ServersService;
  categories: CategoriesService;
  serviceCategories: ServiceCategoriesService;
  assets: AssetsService;
  services: ServicesService;
};

export function catalogTools(catalog: CatalogServices): RegisteredTool[] {
  const byKind = {
    game: catalog.games,
    account: catalog.accounts,
    server: catalog.servers,
    category: catalog.categories,
    service_category: catalog.serviceCategories,
    asset: catalog.assets,
    service: catalog.services,
  } satisfies Record<CatalogKind, unknown>;

  return [
    defineTool({
      name: "list_catalog",
      title: "List catalog items",
      effect: "read",
      description:
        "Lists the catalog items of one kind (game, account, server, category, service_category, asset, or service) with their ids. Filter by gameId; only assets also take a name search q.",
      input: listCatalogInputSchema,
      output: itemsOf(catalogItemSchema),
      run: async (user, { kind, gameId, q }) => ({ items: await byKind[kind].list(user.id, { gameId, q }) }),
    }),
    defineTool({
      name: "get_catalog_item",
      title: "Get a catalog item",
      effect: "read",
      description: "Returns one catalog item by its kind and id.",
      input: getCatalogItemInputSchema,
      output: catalogItemSchema,
      run: async (user, { kind, id }) => byKind[kind].get(user.id, id),
    }),
    defineTool({
      name: "create_catalog_item",
      title: "Create a catalog item",
      effect: "create",
      description:
        "Creates one catalog item of the given kind with its data. Creating a game also creates its default categories and service categories, or, with a reference from search_reference, the categories and service categories of that known game; its servers, assets, and services are not created until you create them. In a game created from a known one, a server, asset, or service takes a referenceId instead of a name, and an existing record of the same entry or name is returned. Names are unique per scope; case is ignored except for accounts.",
      input: createCatalogItemInputSchema,
      output: catalogItemSchema,
      run: (user, input) => create(catalog, user.id, input),
    }),
    defineTool({
      name: "update_catalog_item",
      title: "Update a catalog item",
      effect: "update",
      description: "Changes one catalog item of the given kind. Send only the fields to change.",
      input: updateCatalogItemInputSchema,
      output: catalogItemSchema,
      run: (user, input) => update(catalog, user.id, input),
    }),
    defineTool({
      name: "delete_catalog_item",
      title: "Delete a catalog item",
      effect: "delete",
      description:
        "Permanently deletes one catalog item by kind and id. Fails with IN_USE while the item is still referenced by other records.",
      input: getCatalogItemInputSchema,
      output: removedSchema,
      run: async (user, { kind, id }) => {
        await byKind[kind].delete(user.id, id);

        return { removed: [id] };
      },
    }),
  ];
}

function create(catalog: CatalogServices, userId: string, input: CreateCatalogItemInput): Promise<CatalogItem> {
  switch (input.kind) {
    case "game":
      return catalog.games.create(userId, input.data);
    case "account":
      return catalog.accounts.create(userId, input.data);
    case "server":
      return catalog.servers.create(userId, input.data);
    case "category":
      return catalog.categories.create(userId, input.data);
    case "service_category":
      return catalog.serviceCategories.create(userId, input.data);
    case "asset":
      return catalog.assets.create(userId, input.data);
    case "service":
      return catalog.services.create(userId, input.data);
  }
}

function update(catalog: CatalogServices, userId: string, input: UpdateCatalogItemInput): Promise<CatalogItem> {
  switch (input.kind) {
    case "game":
      return catalog.games.update(userId, input.id, input.data);
    case "account":
      return catalog.accounts.update(userId, input.id, input.data);
    case "server":
      return catalog.servers.update(userId, input.id, input.data);
    case "category":
      return catalog.categories.update(userId, input.id, input.data);
    case "service_category":
      return catalog.serviceCategories.update(userId, input.id, input.data);
    case "asset":
      return catalog.assets.update(userId, input.id, input.data);
    case "service":
      return catalog.services.update(userId, input.id, input.data);
  }
}
