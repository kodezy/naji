import { z } from "zod";

import {
  amountSchema,
  categoryDrilldownIdsSchema,
  filtersSchema,
  idSchema,
  isoDateSchema,
  isoDateTimeSchema,
  moneySchema,
  nameSchema,
  paginationQuerySchema,
  searchSchema,
  sortOrderSchema,
} from "./common.js";
import { createCustomerSchema } from "./customers.js";

export const DESCRIPTION_MAX_LENGTH = 500;
export const MAX_TRANSACTION_PHOTOS = 3;

const quantitySchema = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER);
const descriptionSchema = z.string().trim().max(DESCRIPTION_MAX_LENGTH);

export const transactionTypeSchema = z.enum(["BUY", "SELL"]);

const transactionFields = {
  gameId: idSchema,
  accountId: idSchema.optional(),
  serverId: idSchema.optional(),
  type: transactionTypeSchema,
  quantity: quantitySchema,
  total: moneySchema,
  occurredOn: isoDateTimeSchema,
  description: descriptionSchema.optional(),
};

export const newAssetSchema = z.strictObject({
  name: nameSchema,
  categoryId: idSchema,
});

export const createTransactionSchema = z
  .strictObject({
    ...transactionFields,
    assetId: idSchema.optional(),
    newAsset: newAssetSchema.optional(),
    customerId: idSchema.optional(),
    newCustomer: createCustomerSchema.optional(),
  })
  .superRefine((value, context) => {
    if ((value.assetId === undefined) === (value.newAsset === undefined)) {
      context.addIssue({ code: "custom", path: ["assetId"], message: "Provide exactly one of assetId or newAsset" });
    }

    if (value.newAsset && value.type !== "BUY") {
      context.addIssue({ code: "custom", path: ["newAsset"], message: "A new asset is only allowed on a purchase" });
    }

    if (value.customerId !== undefined && value.newCustomer !== undefined) {
      context.addIssue({
        code: "custom",
        path: ["customerId"],
        message: "Provide at most one of customerId or newCustomer",
      });
    }
  });

export const updateTransactionSchema = z.strictObject({
  ...transactionFields,
  assetId: idSchema,
  customerId: idSchema.optional(),
});

export const transactionMediaSchema = z.object({ id: z.string(), url: z.string() });

export const transactionSchema = z.object({
  id: z.string(),
  type: transactionTypeSchema,
  gameId: z.string(),
  accountId: z.string().nullable(),
  assetId: z.string(),
  serverId: z.string().nullable(),
  customerId: z.string().nullable(),
  quantity: z.number().int(),
  total: amountSchema,
  unitPrice: amountSchema,
  occurredOn: isoDateTimeSchema,
  description: z.string().nullable(),
  costOfSale: amountSchema.nullable(),
  profit: amountSchema.nullable(),
  createdAt: z.string(),
  asset: z.object({ id: z.string(), name: z.string() }),
  account: z.object({ id: z.string(), name: z.string() }).nullable(),
  server: z.object({ id: z.string(), name: z.string() }).nullable(),
  customer: z.object({ id: z.string(), name: z.string() }).nullable(),
  media: z.array(transactionMediaSchema).max(MAX_TRANSACTION_PHOTOS),
});

export const transactionSortSchema = z.enum([
  "occurredOn",
  "type",
  "asset",
  "game",
  "account",
  "server",
  "customer",
  "quantity",
  "unitPrice",
  "total",
  "profit",
]);

const transactionListFilters = filtersSchema.extend({
  categoryId: categoryDrilldownIdsSchema,
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
  q: searchSchema,
  sort: transactionSortSchema.default("occurredOn"),
  order: sortOrderSchema.default("desc"),
});

const periodIssue = { path: ["to"], message: "to must not be before from" };

export const transactionListQuerySchema = transactionListFilters
  .extend(paginationQuerySchema.shape)
  .refine(validPeriod, periodIssue);

export const transactionLocationQuerySchema = transactionListFilters
  .extend({ pageSize: paginationQuerySchema.shape.pageSize })
  .refine(validPeriod, periodIssue);

export const transactionLocationSchema = z.object({ page: z.number().int().min(1) });

export const transactionPageSchema = z.object({
  items: z.array(transactionSchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  total: z.number().int(),
});

export const suggestionSchema = z
  .object({ gameId: z.string(), accountId: z.string().nullable(), serverId: z.string().nullable() })
  .nullable();

export const balanceQuerySchema = z.object({
  accountId: idSchema.optional(),
  assetId: idSchema,
  serverId: idSchema.optional(),
});

export const stockHoldingSchema = z.object({
  accountId: z.string().nullable(),
  accountName: z.string().nullable(),
  serverId: z.string().nullable(),
  serverName: z.string().nullable(),
  quantity: quantitySchema,
});

export const balanceSchema = z.object({
  quantity: z.number().int().nonnegative(),
  cost: amountSchema,
  averageCost: amountSchema.nullable(),
  holdings: z.array(stockHoldingSchema),
});

export type TransactionType = z.infer<typeof transactionTypeSchema>;
export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;
export type TransactionMediaDto = z.infer<typeof transactionMediaSchema>;
export type TransactionDto = z.infer<typeof transactionSchema>;
export type TransactionSort = z.infer<typeof transactionSortSchema>;
export type TransactionListQuery = z.infer<typeof transactionListQuerySchema>;
export type TransactionLocationQuery = z.infer<typeof transactionLocationQuerySchema>;
export type TransactionLocation = z.infer<typeof transactionLocationSchema>;
export type TransactionPage = z.infer<typeof transactionPageSchema>;
export type Suggestion = z.infer<typeof suggestionSchema>;
export type BalanceQuery = z.infer<typeof balanceQuerySchema>;
export type StockHolding = z.infer<typeof stockHoldingSchema>;
export type Balance = z.infer<typeof balanceSchema>;

function validPeriod({ from, to }: { from?: string; to?: string }) {
  return !from || !to || from <= to;
}
