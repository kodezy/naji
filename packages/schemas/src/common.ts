import { z } from "zod";

export const moneySchema = z
  .string()
  .regex(/^\d+(\.\d{1,2})?$/, "Invalid money amount")
  .refine((value) => Number(value) > 0, {
    message: "Amount must be greater than zero",
  });

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);

    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
  }, "Invalid calendar date");

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

const filterIdSchema = z.string().min(1).optional();

export const filtersSchema = z.object({
  gameId: filterIdSchema,
  accountId: filterIdSchema,
  worldId: filterIdSchema,
  categoryId: filterIdSchema,
  assetId: filterIdSchema,
  customerId: filterIdSchema,
});

export const apiErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  details: z.unknown().optional(),
});

export type Filters = z.infer<typeof filtersSchema>;
export type ApiError = z.infer<typeof apiErrorSchema>;
