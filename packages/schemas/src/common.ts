import { z } from "zod";

export function issueCopy(message: string, i18n: string) {
  return { message, params: { i18n } };
}

export const moneySchema = z
  .string()
  .refine((value) => /^\d+(\.\d{1,2})?$/.test(value), issueCopy("Invalid money amount", "invalidMoneyAmount"))
  .refine((value) => Number(value) > 0, issueCopy("Amount must be greater than zero", "amountGreaterThanZero"));

export const isoDateSchema = z
  .string()
  .refine((value) => /^\d{4}-\d{2}-\d{2}$/.test(value), issueCopy("Expected YYYY-MM-DD", "expectedIsoDate"))
  .refine(
    (value) => {
      const date = new Date(`${value}T00:00:00Z`);

      return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
    },
    issueCopy("Invalid calendar date", "invalidCalendarDate"),
  );

export const isoDateTimeSchema = z
  .string()
  .refine(
    (value) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value),
    issueCopy("Expected YYYY-MM-DDTHH:mm", "expectedIsoDateTime"),
  )
  .refine(
    (value) => {
      const date = new Date(`${value}:00.000Z`);

      return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
    },
    issueCopy("Invalid date and time", "invalidDateAndTime"),
  );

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
    .refine((ids) => new Set(ids).size === ids.length, issueCopy("Ids must be unique", "idsMustBeUnique")),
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
