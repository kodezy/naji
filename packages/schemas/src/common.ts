import { z } from "zod";

export const NAME_MAX_LENGTH = 100;
export const DEFAULT_PAGE_SIZE = 25;
export const MAX_PAGE_SIZE = 100;
export const MAX_FILTER_IDS = 50;
export const MAX_BULK_IDS = 100;
export const MAX_AMOUNT = 999_999_999_999.99;

const NULL_CHARACTER = "\0";

export const textSchema = z.string().refine((value) => !value.includes(NULL_CHARACTER), "Invalid character");
export const idSchema = textSchema.min(1);

export const uniqueIdsSchema = z.array(idSchema).max(MAX_FILTER_IDS).refine(hasUniqueIds, "Ids must be unique");
export const nameSchema = textSchema.trim().min(1).max(NAME_MAX_LENGTH);
export const searchSchema = textSchema.trim().min(1).optional();
export const amountSchema = z.string();
export const referenceLocaleSchema = z.enum(["pt-BR", "en-US"]);
export const sortOrderSchema = z.enum(["asc", "desc"]);

export const moneySchema = z
  .string()
  .regex(/^\d+(\.\d{1,2})?$/, "Invalid money amount")
  .refine((value) => Number(value) > 0, {
    message: "Amount must be greater than zero",
  })
  .refine((value) => Number(value) <= MAX_AMOUNT, { message: "Amount is out of range" });

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);

    return isStorable(date) && date.toISOString().startsWith(value);
  }, "Invalid calendar date");

export const isoDateTimeSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Expected YYYY-MM-DDTHH:mm")
  .refine((value) => {
    const date = new Date(`${value}:00.000Z`);

    return isStorable(date) && date.toISOString().startsWith(value);
  }, "Invalid date and time");

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

export const periodOrderIssue = { path: ["to"], message: "to must not be before from" };

export const SEND_A_FIELD = { message: "Send at least one field" };

export const bulkDeleteSchema = z.strictObject({
  ids: z.array(idSchema).min(1).max(MAX_BULK_IDS).refine(hasUniqueIds, "Ids must be unique"),
});

export const bulkIdsQuerySchema = z.object({
  ids: z
    .string()
    .transform((value) => value.split(","))
    .pipe(bulkDeleteSchema.shape.ids),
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

export type ReferenceLocale = z.infer<typeof referenceLocaleSchema>;
export type SortOrder = z.infer<typeof sortOrderSchema>;
export type BulkDeleteInput = z.infer<typeof bulkDeleteSchema>;
export type BulkIdsQuery = z.infer<typeof bulkIdsQuerySchema>;
export type Filters = z.infer<typeof filtersSchema>;
export type ApiError = z.infer<typeof apiErrorSchema>;

export function isPeriodOrdered({ from, to }: { from?: string; to?: string }): boolean {
  return !from || !to || from <= to;
}

export function hasField(value: Record<string, unknown>): boolean {
  return Object.values(value).some((field) => field !== undefined);
}

function isStorable(date: Date): boolean {
  return !Number.isNaN(date.getTime()) && date.getUTCFullYear() > 0;
}

function hasUniqueIds(ids: string[]): boolean {
  return new Set(ids).size === ids.length;
}
