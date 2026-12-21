import {
  communitiesQuerySchema,
  communitySummarySchema,
  customerSummarySchema,
  customersOverviewSchema,
  customersQuerySchema,
  itemsOf,
} from "@naji/schemas";
import { z } from "zod";

import type { CommunitiesService } from "../../communities/communities.service.js";
import type { CustomersService } from "../../customers/customers.service.js";
import { defineTool, type RegisteredTool } from "./tool.js";

export function customerTools(customers: CustomersService, communities: CommunitiesService): RegisteredTool[] {
  return [
    defineTool({
      name: "list_customers",
      title: "List customers",
      effect: "read",
      description: "Lists customers with their communities and their trade summary for the optional period (from, to).",
      input: customersQuerySchema,
      output: itemsOf(customerSummarySchema),
      run: async (user, query) => ({ items: await customers.list(user.id, query) }),
    }),
    defineTool({
      name: "get_customer",
      title: "Get a customer",
      effect: "read",
      description: "Returns one customer by id with the trade summary.",
      input: z.object({ id: z.string().min(1) }),
      output: customerSummarySchema,
      run: (user, { id }) => customers.get(user.id, id),
    }),
    defineTool({
      name: "get_customers_overview",
      title: "Get the customers overview",
      effect: "read",
      description: "Returns how many customers were active in the optional period (from, to).",
      input: customersQuerySchema,
      output: customersOverviewSchema,
      run: (user, query) => customers.overview(user.id, query),
    }),
    defineTool({
      name: "list_communities",
      title: "List communities",
      effect: "read",
      description: "Lists communities with their members and their trade summary for the optional period (from, to).",
      input: communitiesQuerySchema,
      output: itemsOf(communitySummarySchema),
      run: async (user, query) => ({ items: await communities.list(user.id, query) }),
    }),
  ];
}
