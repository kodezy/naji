import {
  communitiesQuerySchema,
  communitySchema,
  communitySummarySchema,
  createCommunitySchema,
  itemsOf,
  removedSchema,
  updateCommunityInputSchema,
} from "@naji/schemas";
import { z } from "zod";

import type { CommunitiesService } from "../../communities/communities.service.js";
import { defineTool, type RegisteredTool } from "./tool.js";

export function communityTools(communities: CommunitiesService): RegisteredTool[] {
  return [
    defineTool({
      name: "list_communities",
      title: "List communities",
      effect: "read",
      description: "Lists communities with their members and their trade summary for the optional period (from, to).",
      input: communitiesQuerySchema,
      output: itemsOf(communitySummarySchema),
      run: async (user, query) => ({ items: await communities.list(user.id, query) }),
    }),
    defineTool({
      name: "create_community",
      title: "Create a community",
      effect: "create",
      description: "Creates a community, optionally with its members by customerIds.",
      input: createCommunitySchema,
      output: communitySchema,
      run: (user, input) => communities.create(user.id, input),
    }),
    defineTool({
      name: "update_community",
      title: "Update a community",
      effect: "update",
      description: "Changes a community. Send only the fields to change; customerIds replaces the members.",
      input: updateCommunityInputSchema,
      output: communitySchema,
      run: (user, { id, data }) => communities.update(user.id, id, data),
    }),
    defineTool({
      name: "delete_community",
      title: "Delete a community",
      effect: "delete",
      description: "Permanently deletes a community. Its customers stay.",
      input: z.object({ id: z.string().min(1) }),
      output: removedSchema,
      run: async (user, { id }) => {
        await communities.remove(user.id, id);

        return { removed: [id] };
      },
    }),
  ];
}
