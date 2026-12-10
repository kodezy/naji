import { z } from "zod";

import { amountSchema, isoDateSchema, isoDateTimeSchema, nameSchema, searchSchema } from "./common.js";

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{1,14}$/, "Enter a valid phone number");

export const createCustomerSchema = z.strictObject({ name: nameSchema, phone: phoneSchema.optional() });
export const updateCustomerSchema = z.strictObject({
  name: nameSchema.optional(),
  phone: phoneSchema.nullable().optional(),
});
export const customersQuerySchema = z
  .object({
    q: searchSchema,
    from: isoDateSchema.optional(),
    to: isoDateSchema.optional(),
  })
  .refine(({ from, to }) => !from || !to || from <= to, { path: ["to"], message: "to must not be before from" });

export const customerSchema = z.object({ id: z.string(), name: z.string(), phone: z.string().nullable() });

export const customerSummarySchema = customerSchema.extend({
  totalBought: amountSchema,
  totalSold: amountSchema,
  transactions: z.number().int(),
  realizedProfit: amountSchema,
  lastTransactionOn: isoDateTimeSchema.nullable(),
});

export const customersInUseDetailsSchema = z.object({ customerIds: z.array(z.string()) });

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
export type CustomersQuery = z.infer<typeof customersQuerySchema>;
export type Customer = z.infer<typeof customerSchema>;
export type CustomerSummary = z.infer<typeof customerSummarySchema>;
