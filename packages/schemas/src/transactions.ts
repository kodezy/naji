import { z } from "zod";

import { filtersSchema, isoDateSchema, moneySchema, paginationQuerySchema } from "./common.js";
import { customerFieldsSchema } from "./customers.js";

const idSchema = z.string().min(1);
const quantitySchema = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER);
const descriptionSchema = z.string().trim().max(500);

export const transactionTypeSchema = z.enum(["BUY", "SELL"]);

const transactionFields = {
  gameId: idSchema,
  accountId: idSchema,
  worldId: idSchema.optional(),
  type: transactionTypeSchema,
  quantity: quantitySchema,
  total: moneySchema,
  occurredOn: isoDateSchema,
  description: descriptionSchema.optional(),
};

export const newAssetSchema = z.strictObject({
  name: z.string().trim().min(1).max(100),
  categoryId: idSchema,
});

export const createTransactionSchema = z
  .strictObject({
    ...transactionFields,
    assetId: idSchema.optional(),
    newAsset: newAssetSchema.optional(),
    customerId: idSchema.optional(),
    newCustomer: customerFieldsSchema.optional(),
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

export const transactionSchema = z.object({
  id: z.string(),
  type: transactionTypeSchema,
  gameId: z.string(),
  accountId: z.string(),
  assetId: z.string(),
  worldId: z.string().nullable(),
  customerId: z.string().nullable(),
  quantity: z.number().int(),
  total: z.string(),
  unitPrice: z.string(),
  occurredOn: isoDateSchema,
  description: z.string().nullable(),
  costOfSale: z.string().nullable(),
  profit: z.string().nullable(),
  createdAt: z.string(),
  asset: z.object({ id: z.string(), name: z.string(), isCurrency: z.boolean() }),
  account: z.object({ id: z.string(), name: z.string() }),
  world: z.object({ id: z.string(), name: z.string() }).nullable(),
  customer: z.object({ id: z.string(), name: z.string() }).nullable(),
});

export const transactionListQuerySchema = filtersSchema
  .extend({
    from: isoDateSchema.optional(),
    to: isoDateSchema.optional(),
    q: z.string().trim().min(1).optional(),
  })
  .extend(paginationQuerySchema.shape)
  .refine(({ from, to }) => !from || !to || from <= to, { path: ["to"], message: "to must not be before from" });

export const transactionPageSchema = z.object({
  items: z.array(transactionSchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  total: z.number().int(),
});

export const suggestionSchema = z
  .object({ gameId: z.string(), accountId: z.string(), worldId: z.string().nullable() })
  .nullable();

export const balanceQuerySchema = z.object({
  accountId: idSchema,
  assetId: idSchema,
  worldId: idSchema.optional(),
});

export const balanceSchema = z.object({
  quantity: z.number().int(),
  cost: z.string(),
  averageCost: z.string().nullable(),
});

export const insufficientBalanceDetailsSchema = z.object({
  transactionId: z.string(),
  occurredOn: isoDateSchema,
  available: z.number().int(),
  requested: z.number().int(),
});

export type TransactionType = z.infer<typeof transactionTypeSchema>;
export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;
export type TransactionDto = z.infer<typeof transactionSchema>;
export type TransactionListQuery = z.infer<typeof transactionListQuerySchema>;
export type TransactionPage = z.infer<typeof transactionPageSchema>;
export type Suggestion = z.infer<typeof suggestionSchema>;
export type BalanceQuery = z.infer<typeof balanceQuerySchema>;
export type Balance = z.infer<typeof balanceSchema>;
export type InsufficientBalanceDetails = z.infer<typeof insufficientBalanceDetailsSchema>;
