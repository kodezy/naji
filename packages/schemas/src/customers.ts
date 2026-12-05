import { z } from "zod";

const nameSchema = z.string().trim().min(1).max(100);
const phoneSchema = z.string().trim().min(1).max(30);

export const customerFieldsSchema = z.strictObject({ name: nameSchema, phone: phoneSchema.optional() });
export const createCustomerSchema = customerFieldsSchema;
export const updateCustomerSchema = z.strictObject({
  name: nameSchema.optional(),
  phone: phoneSchema.nullable().optional(),
});
export const customersQuerySchema = z.object({ q: z.string().trim().min(1).optional() });

export const customerSchema = z.object({ id: z.string(), name: z.string(), phone: z.string().nullable() });

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
export type CustomersQuery = z.infer<typeof customersQuerySchema>;
export type Customer = z.infer<typeof customerSchema>;
