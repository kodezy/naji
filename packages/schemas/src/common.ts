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

export const isoDateTimeSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Expected YYYY-MM-DDTHH:mm")
  .refine((value) => {
    const date = new Date(`${value}:00.000Z`);

    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
  }, "Invalid date and time");

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export const MAX_FILTER_IDS = 50;
export const MAX_BULK_IDS = 100;

export const bulkDeleteSchema = z.strictObject({
  ids: z
    .array(z.string().min(1))
    .min(1)
    .max(MAX_BULK_IDS)
    .refine((ids) => new Set(ids).size === ids.length, "Ids must be unique"),
});

const filterIdsSchema = z
  .string()
  .transform((value) =>
    value
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean),
  )
  .pipe(z.array(z.string()).min(1).max(MAX_FILTER_IDS))
  .optional();

export const filtersSchema = z.object({
  gameId: filterIdsSchema,
  accountId: filterIdsSchema,
  worldId: filterIdsSchema,
  categoryId: filterIdsSchema,
  assetId: filterIdsSchema,
  customerId: filterIdsSchema,
});

export const apiErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  details: z.unknown().optional(),
});

export type BulkDeleteInput = z.infer<typeof bulkDeleteSchema>;
export type Filters = z.infer<typeof filtersSchema>;
export type ApiError = z.infer<typeof apiErrorSchema>;
