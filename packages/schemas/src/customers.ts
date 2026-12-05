import { z } from "zod";

import { isoDateSchema } from "./common.js";

const nameSchema = z.string().trim().min(1).max(100);
const phoneSchema = z.string().trim().min(1).max(30);

export const customerFieldsSchema = z.strictObject({ name: nameSchema, phone: phoneSchema.optional() });
export const createCustomerSchema = customerFieldsSchema;
export const updateCustomerSchema = z.strictObject({
  name: nameSchema.optional(),
  phone: phoneSchema.nullable().optional(),
});
export const customersQuerySchema = z
  .object({
    q: z.string().trim().min(1).optional(),
    from: isoDateSchema.optional(),
    to: isoDateSchema.optional(),
  })
  .refine(({ from, to }) => !from || !to || from <= to, { path: ["to"], message: "to must not be before from" });
export const customerPeriodSchema = z.object({ from: isoDateSchema.optional(), to: isoDateSchema.optional() });

export const customerSchema = z.object({ id: z.string(), name: z.string(), phone: z.string().nullable() });

export const customerSummarySchema = customerSchema.extend({
  totalBought: z.string(),
  totalSold: z.string(),
  transactions: z.number().int(),
  realizedProfit: z.string(),
  lastTransactionOn: isoDateSchema.nullable(),
});

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
export type CustomersQuery = z.infer<typeof customersQuerySchema>;
export type Customer = z.infer<typeof customerSchema>;
export type CustomerSummary = z.infer<typeof customerSummarySchema>;
