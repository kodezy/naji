import { z } from "zod";

import { isoDateSchema, isoDateTimeSchema, issueCopy } from "./common.js";

const nameSchema = z.string().trim().min(1).max(100);
const phoneSchema = z
  .string()
  .trim()
  .refine((value) => /^\+[1-9]\d{1,14}$/.test(value), issueCopy("Enter a valid phone number", "enterValidPhone"));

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
  .refine(({ from, to }) => !from || !to || from <= to, {
    path: ["to"],
    ...issueCopy("to must not be before from", "toMustNotBeBeforeFrom"),
  });

export const customerSchema = z.object({ id: z.string(), name: z.string(), phone: z.string().nullable() });

export const customerSummarySchema = customerSchema.extend({
  totalBought: z.string(),
  totalSold: z.string(),
  transactions: z.number().int(),
  realizedProfit: z.string(),
  lastTransactionOn: isoDateTimeSchema.nullable(),
});

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
export type CustomersQuery = z.infer<typeof customersQuerySchema>;
export type Customer = z.infer<typeof customerSchema>;
export type CustomerSummary = z.infer<typeof customerSummarySchema>;

export const customersInUseDetailsSchema = z.object({ customerIds: z.array(z.string()) });
