import { suggestionSchema, transactionListQuerySchema, transactionPageSchema, transactionSchema } from "@naji/schemas";
import { z } from "zod";

import type { TransactionsService } from "../../transactions/transactions.service.js";
import { defineTool, type RegisteredTool } from "./tool.js";

export function transactionTools(transactions: TransactionsService): RegisteredTool[] {
  return [
    defineTool({
      name: "list_transactions",
      title: "List transactions",
      effect: "read",
      description:
        "Lists trades, newest first by default, with search, filters, sorting, and pagination. Each page holds at most 100 items.",
      input: transactionListQuerySchema,
      output: transactionPageSchema,
      run: (user, query) => transactions.list(user.id, query),
    }),
    defineTool({
      name: "get_transaction",
      title: "Get a transaction",
      effect: "read",
      description: "Returns one trade by id.",
      input: z.object({ id: z.string().min(1) }),
      output: transactionSchema,
      run: (user, { id }) => transactions.get(user.id, id),
    }),
    defineTool({
      name: "get_transaction_suggestion",
      title: "Get the suggested game",
      effect: "read",
      description: "Returns the game the web app would preselect for a new trade.",
      input: z.object({}),
      output: suggestionSchema,
      run: (user) => transactions.suggestion(user.id),
    }),
  ];
}
