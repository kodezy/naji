import { randomUUID } from "node:crypto";

import {
  bulkDeleteSchema,
  createTransactionInputSchema,
  MAX_BULK_IDS,
  MAX_PAGE_SIZE,
  recordIdInputSchema,
  removedSchema,
  suggestionSchema,
  transactionListQuerySchema,
  transactionPageSchema,
  transactionSchema,
  updateTransactionInputSchema,
} from "@naji/schemas";
import { z } from "zod";

import type { TransactionsService } from "../../transactions/transactions.service.js";
import { defineTool, type RegisteredTool } from "./tool.js";

export function transactionTools(transactions: TransactionsService): RegisteredTool[] {
  return [
    defineTool({
      name: "list_transactions",
      title: "List transactions",
      effect: "read",
      description: `Lists transactions (purchases, sales, and services), newest first by default, with search, filters, sorting, and pagination. Each page holds at most ${MAX_PAGE_SIZE} items.`,
      input: transactionListQuerySchema,
      output: transactionPageSchema,
      run: (user, query) => transactions.list(user.id, query),
    }),
    defineTool({
      name: "get_transaction",
      title: "Get a transaction",
      effect: "read",
      description: "Returns one purchase, sale, or service by id.",
      input: recordIdInputSchema,
      output: transactionSchema,
      run: (user, { id }) => transactions.get(user.id, id),
    }),
    defineTool({
      name: "get_transaction_suggestion",
      title: "Get the suggested game",
      effect: "read",
      description: "Returns the game the web app would preselect for a new transaction.",
      input: z.object({}),
      output: suggestionSchema,
      run: (user) => transactions.suggestion(user.id),
    }),
    defineTool({
      name: "create_transaction",
      title: "Create a transaction",
      effect: "create",
      description:
        "Records a purchase, a sale, or a service. newAsset and newService create the record from a name and a category. To use an entry of search_reference, register it first with create_catalog_item and its referenceId, then pass the id it returns; servers are always passed by id. Pass an idempotencyKey (a UUID you generate) whenever the call may be retried: the same key and body returns the stored result, and the same key with another body fails with IDEMPOTENCY_KEY_REUSED.",
      input: createTransactionInputSchema,
      output: transactionSchema,
      run: (user, { idempotencyKey, data }) => transactions.create(user.id, idempotencyKey ?? randomUUID(), data),
    }),
    defineTool({
      name: "update_transaction",
      title: "Update a transaction",
      effect: "update",
      description:
        "Changes a recorded trade or service, for example to complete a service in progress. Editing a past trade recalculates later balances and profit.",
      input: updateTransactionInputSchema,
      output: transactionSchema,
      run: (user, { id, data }) => transactions.update(user.id, id, data),
    }),
    defineTool({
      name: "delete_transactions",
      title: "Delete transactions",
      effect: "delete",
      description: `Permanently deletes 1 to ${MAX_BULK_IDS} purchases, sales, or services, all or nothing; one id deletes a single one. Deleting purchases or sales rewrites stock balances and profit from that point on.`,
      input: bulkDeleteSchema,
      output: removedSchema,
      run: async (user, { ids }) => {
        await transactions.removeMany(user.id, ids);

        return { removed: ids };
      },
    }),
  ];
}
