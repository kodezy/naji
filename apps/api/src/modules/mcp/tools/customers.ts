import {
  communitiesQuerySchema,
  communitySchema,
  communitySummarySchema,
  createCommunitySchema,
  createCustomerSchema,
  customerSchema,
  customerSummarySchema,
  customersOverviewSchema,
  customersQuerySchema,
  itemsOf,
  updateCommunityInputSchema,
  updateCustomerInputSchema,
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
    defineTool({
      name: "create_customer",
      title: "Create a customer",
      effect: "create",
      description: "Creates a customer, optionally linking them to communities by communityIds.",
      input: createCustomerSchema,
      output: customerSchema,
      run: (user, input) => customers.create(user.id, input),
    }),
    defineTool({
      name: "update_customer",
      title: "Update a customer",
      effect: "update",
      description: "Changes a customer. Send only the fields to change; communityIds replaces the community links.",
      input: updateCustomerInputSchema,
      output: customerSchema,
      run: (user, { id, data }) => customers.update(user.id, id, data),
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
  ];
}
