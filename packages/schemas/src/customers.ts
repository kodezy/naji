import { z } from "zod";

import {
  amountSchema,
  hasField,
  isoDateSchema,
  isoDateTimeSchema,
  isPeriodOrdered,
  nameSchema,
  periodOrderIssue,
  SEND_A_FIELD,
  searchSchema,
  uniqueIdsSchema,
} from "./common.js";
import { communityIconSchema } from "./communities.js";

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{1,14}$/, "Enter a valid phone number");

export const newCustomerSchema = z.strictObject({ name: nameSchema, phone: phoneSchema.optional() });
export const createCustomerSchema = z.strictObject({
  ...newCustomerSchema.shape,
  communityIds: uniqueIdsSchema.optional(),
});
export const updateCustomerSchema = z
  .strictObject({
    name: nameSchema.optional(),
    phone: phoneSchema.nullable().optional(),
    communityIds: uniqueIdsSchema.optional(),
  })
  .refine(hasField, SEND_A_FIELD);
export const customersQuerySchema = z
  .object({
    q: searchSchema,
    from: isoDateSchema.optional(),
    to: isoDateSchema.optional(),
  })
  .refine(isPeriodOrdered, periodOrderIssue);

export const customerCommunitySchema = z.object({ id: z.string(), name: z.string(), icon: communityIconSchema });

export const customerSchema = z.object({
  id: z.string(),
  name: z.string(),
  phone: z.string().nullable(),
  communities: z.array(customerCommunitySchema),
});

export const customerSummarySchema = customerSchema.extend({
  totalBought: amountSchema,
  totalSold: amountSchema,
  transactions: z.number().int(),
  realizedProfit: amountSchema,
  lastTransactionOn: isoDateTimeSchema.nullable(),
});

export const customersOverviewSchema = z.object({ active: z.number().int() });

export const customerDeletionImpactSchema = z.object({
  transactions: z.int().nonnegative(),
  games: z.int().nonnegative(),
});

export const deleteCustomerWithTransactionsSchema = customerDeletionImpactSchema.extend({ name: nameSchema }).strict();

export type CustomerDeletionImpact = z.infer<typeof customerDeletionImpactSchema>;
export type DeleteCustomerWithTransactionsInput = z.infer<typeof deleteCustomerWithTransactionsSchema>;

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
export type CustomersQuery = z.infer<typeof customersQuerySchema>;
export type CustomersOverview = z.infer<typeof customersOverviewSchema>;
export type Customer = z.infer<typeof customerSchema>;
export type CustomerSummary = z.infer<typeof customerSummarySchema>;
