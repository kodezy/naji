import { z } from "zod";

export const NAME_MAX_LENGTH = 100;
export const DEFAULT_PAGE_SIZE = 25;
export const MAX_FILTER_IDS = 50;
export const MAX_BULK_IDS = 100;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export const idSchema = z.string().min(1);

export const uniqueIdsSchema = z
  .array(idSchema)
  .max(MAX_FILTER_IDS)
  .refine((ids) => new Set(ids).size === ids.length, "Ids must be unique");
export const nameSchema = z.string().trim().min(1).max(NAME_MAX_LENGTH);
export const searchSchema = z.string().trim().min(1).optional();
export const amountSchema = z.string();
export const sortOrderSchema = z.enum(["asc", "desc"]);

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
  pageSize: z.coerce.number().int().min(1).max(100).default(DEFAULT_PAGE_SIZE),
});

export const periodOrderIssue = { path: ["to"], message: "to must not be before from" };

export function isPeriodOrdered({ from, to }: { from?: string; to?: string }): boolean {
  return !from || !to || from <= to;
}

export const bulkDeleteSchema = z.strictObject({
  ids: z
    .array(idSchema)
    .min(1)
    .max(MAX_BULK_IDS)
    .refine((ids) => new Set(ids).size === ids.length, "Ids must be unique"),
});

const filterIdsInput = z.string().transform((value) =>
  value
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean),
);
const filterIds = z.array(idSchema).min(1);
export const filterIdsSchema = filterIdsInput.pipe(filterIds.max(MAX_FILTER_IDS)).optional();

export const categoryDrilldownIdsSchema = filterIdsInput.pipe(filterIds).optional();

export const filtersSchema = z.object({
  gameId: filterIdsSchema,
  accountId: filterIdsSchema,
  serverId: filterIdsSchema,
  categoryId: filterIdsSchema,
  assetId: filterIdsSchema,
  customerId: filterIdsSchema,
  communityId: filterIdsSchema,
});

export const apiErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  details: z.unknown().optional(),
});

export type SortOrder = z.infer<typeof sortOrderSchema>;
export type BulkDeleteInput = z.infer<typeof bulkDeleteSchema>;
export type Filters = z.infer<typeof filtersSchema>;
export type ApiError = z.infer<typeof apiErrorSchema>;
