import { itemsOf, referenceEntrySchema, type SearchReferenceInput, searchReferenceInputSchema } from "@naji/schemas";

import type { ReferenceCatalogService } from "../../reference/reference.service.js";
import { defineTool, type RegisteredTool } from "./tool.js";

export function referenceTools(reference: ReferenceCatalogService): RegisteredTool[] {
  return [
    defineTool({
      name: "search_reference",
      title: "Search the reference catalog",
      effect: "read",
      description:
        "Looks up the games Naji knows, and the servers, services, and assets of one of them by its reference gameId. Assets come 50 per page, A to Z, or best match first with a search text q; ask for the next page while a page comes full.",
      input: searchReferenceInputSchema,
      output: itemsOf(referenceEntrySchema),
      run: async (_user, input) => ({ items: await search(reference, input) }),
    }),
  ];
}

async function search(reference: ReferenceCatalogService, input: SearchReferenceInput) {
  switch (input.kind) {
    case "games":
      return reference.listGames();
    case "servers":
      return reference.listServers(input.gameId);
    case "services":
      return reference.listServices(input.gameId);
    case "assets":
      return (await reference.searchAssets(input.gameId, input)).items;
  }
}
