import {
  type CatalogItem,
  type CatalogKind,
  catalogItemSchema,
  getCatalogItemInputSchema,
  itemsOf,
  listCatalogInputSchema,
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
  ];
}
