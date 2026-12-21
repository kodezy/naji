import {
  inventoryAssetSchema,
  inventoryBalanceQuerySchema,
  inventoryBalanceSchema,
  inventoryQuerySchema,
  itemsOf,
} from "@naji/schemas";

import type { InventoryService } from "../../inventory/inventory.service.js";
import { defineTool, type RegisteredTool } from "./tool.js";

export function inventoryTools(inventory: InventoryService): RegisteredTool[] {
  return [
    defineTool({
      name: "list_inventory",
      title: "List inventory",
      effect: "read",
      description: "Lists the stock in hand per asset, with the breakdown by account and server.",
      input: inventoryQuerySchema,
      output: itemsOf(inventoryAssetSchema),
      run: async (user, query) => ({ items: await inventory.list(user.id, query) }),
    }),
    defineTool({
      name: "get_stock_balance",
      title: "Get a stock balance",
      effect: "read",
      description:
        "Returns the quantity and cost of one asset at one account and server, optionally as of a date and time (occurredOn).",
      input: inventoryBalanceQuerySchema,
      output: inventoryBalanceSchema,
      run: (user, query) => inventory.balance(user.id, query),
    }),
  ];
}
