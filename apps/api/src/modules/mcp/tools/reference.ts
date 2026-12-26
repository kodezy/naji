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
        "Looks up the games Naji knows, and the servers, services, and assets of one of them by its reference gameId. Assets need a search text q of 2 characters or more and return at most 20 matches.",
      input: searchReferenceInputSchema,
      output: itemsOf(referenceEntrySchema),
      run: async (_user, input) => ({ items: await search(reference, input) }),
    }),
  ];
}

function search(reference: ReferenceCatalogService, input: SearchReferenceInput) {
  switch (input.kind) {
    case "games":
      return reference.listGames();
    case "servers":
      return reference.listServers(input.gameId);
    case "services":
      return reference.listServices(input.gameId);
    case "assets":
      return reference.searchAssets(input.gameId, input.q);
  }
}
