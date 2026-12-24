import {
  bulkDeleteSchema,
  createCustomerSchema,
  customerSchema,
  customerSummarySchema,
  customersOverviewSchema,
  customersQuerySchema,
  itemsOf,
  MAX_BULK_IDS,
  recordIdInputSchema,
  removedSchema,
  updateCustomerInputSchema,
} from "@naji/schemas";

import type { CustomersService } from "../../customers/customers.service.js";
import { defineTool, type RegisteredTool } from "./tool.js";

export function customerTools(customers: CustomersService): RegisteredTool[] {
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
      input: recordIdInputSchema,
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
      name: "delete_customers",
      title: "Delete customers",
      effect: "delete",
      description: `Permanently deletes 1 to ${MAX_BULK_IDS} customers, all or nothing. Their transactions stay in the history without a customer.`,
      input: bulkDeleteSchema,
      output: removedSchema,
      run: async (user, { ids }) => {
        await customers.removeMany(user.id, ids);

        return { removed: ids };
      },
    }),
  ];
}
