import {
  type CatalogItem,
  type CatalogKind,
  type CreateCatalogItemInput,
  catalogItemSchema,
  createCatalogItemInputSchema,
  getCatalogItemInputSchema,
  itemsOf,
  linkedGameSchema,
  listCatalogInputSchema,
  removedSchema,
  setGameReferenceInputSchema,
  type UpdateCatalogItemInput,
  updateCatalogItemInputSchema,
} from "@naji/schemas";

import type { CatalogService } from "../../catalog/catalog.service.js";
import { defineTool, type RegisteredTool } from "./tool.js";

export function catalogTools(catalog: CatalogService): RegisteredTool[] {
  const lists: Record<
    CatalogKind,
    (userId: string, gameId: string | undefined, q: string | undefined) => Promise<CatalogItem[]>
  > = {
    game: (userId) => catalog.listGames(userId),
    account: (userId, gameId) => catalog.listAccounts(userId, { gameId }),
    server: (userId, gameId) => catalog.listServers(userId, { gameId }),
    category: (userId, gameId) => catalog.listCategories(userId, { gameId }),
    service_type: (userId, gameId) => catalog.listServiceTypes(userId, { gameId }),
    asset: (userId, gameId, q) => catalog.listAssets(userId, { gameId, q }),
    service: (userId, gameId) => catalog.listServices(userId, { gameId }),
  };
  const gets: Record<CatalogKind, (userId: string, id: string) => Promise<CatalogItem>> = {
    game: (userId, id) => catalog.getGame(userId, id),
    account: (userId, id) => catalog.getAccount(userId, id),
    server: (userId, id) => catalog.getServer(userId, id),
    category: (userId, id) => catalog.getCategory(userId, id),
    service_type: (userId, id) => catalog.getServiceType(userId, id),
    asset: (userId, id) => catalog.getAsset(userId, id),
    service: (userId, id) => catalog.getService(userId, id),
  };

  return [
    defineTool({
      name: "list_catalog",
      title: "List catalog items",
      effect: "read",
      description:
        "Lists the catalog items of one kind (game, account, server, category, service_type, asset, or service) with their ids. Filter by gameId; only assets also take a name search q.",
      input: listCatalogInputSchema,
      output: itemsOf(catalogItemSchema),
      run: async (user, { kind, gameId, q }) => ({ items: await lists[kind](user.id, gameId, q) }),
    }),
    defineTool({
      name: "get_catalog_item",
      title: "Get a catalog item",
      effect: "read",
      description: "Returns one catalog item by its kind and id.",
      input: getCatalogItemInputSchema,
      output: catalogItemSchema,
      run: async (user, { kind, id }) => gets[kind](user.id, id),
    }),
    defineTool({
      name: "create_catalog_item",
      title: "Create a catalog item",
      effect: "create",
      description:
        "Creates one catalog item of the given kind with its data. Creating a game also creates its default categories and service types, or, with a reference from search_reference, the categories, currencies, and chosen servers of that known game. In a game created from the reference, a server, asset, or service takes a referenceId and locale instead of a name, and an existing record of the same entry or name is returned. Names are unique per scope; case is ignored except for accounts.",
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
      name: "set_game_reference",
      title: "Link a game to the reference catalog",
      effect: "update",
      description:
        "Links a game to a known game from search_reference, so its records with the same names are matched, or unlinks it when referenceGameId is null. Records are never created, renamed, or removed. Returns how many records were matched.",
      input: setGameReferenceInputSchema,
      output: linkedGameSchema,
      run: async (user, { id, referenceGameId }) =>
        referenceGameId
          ? catalog.linkGame(user.id, id, { gameId: referenceGameId })
          : { game: await catalog.unlinkGame(user.id, id), attached: 0 },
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
        await remove(catalog, user.id, kind, id);

        return { removed: [id] };
      },
    }),
  ];
}

function create(catalog: CatalogService, userId: string, input: CreateCatalogItemInput): Promise<CatalogItem> {
  switch (input.kind) {
    case "game":
      return catalog.createGame(userId, input.data);
    case "account":
      return catalog.createAccount(userId, input.data);
    case "server":
      return catalog.createServer(userId, input.data);
    case "category":
      return catalog.createCategory(userId, input.data);
    case "service_type":
      return catalog.createServiceType(userId, input.data);
    case "asset":
      return catalog.createAsset(userId, input.data);
    case "service":
      return catalog.createService(userId, input.data);
  }
}

function update(catalog: CatalogService, userId: string, input: UpdateCatalogItemInput): Promise<CatalogItem> {
  switch (input.kind) {
    case "game":
      return catalog.updateGame(userId, input.id, input.data);
    case "account":
      return catalog.updateAccount(userId, input.id, input.data);
    case "server":
      return catalog.updateServer(userId, input.id, input.data);
    case "category":
      return catalog.updateCategory(userId, input.id, input.data);
    case "service_type":
      return catalog.updateServiceType(userId, input.id, input.data);
    case "asset":
      return catalog.updateAsset(userId, input.id, input.data);
    case "service":
      return catalog.updateService(userId, input.id, input.data);
  }
}

function remove(catalog: CatalogService, userId: string, kind: CatalogKind, id: string): Promise<void> {
  switch (kind) {
    case "game":
      return catalog.deleteGame(userId, id);
    case "account":
      return catalog.deleteAccount(userId, id);
    case "server":
      return catalog.deleteServer(userId, id);
    case "category":
      return catalog.deleteCategory(userId, id);
    case "service_type":
      return catalog.deleteServiceType(userId, id);
    case "asset":
      return catalog.deleteAsset(userId, id);
    case "service":
      return catalog.deleteService(userId, id);
  }
}
