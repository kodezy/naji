import { z } from "zod";

import { categoryIconSchema, referenceFields } from "./catalog.js";
import {
  amountSchema,
  categoryDrilldownIdsSchema,
  filterIdsSchema,
  filtersSchema,
  idSchema,
  isoDateSchema,
  isoDateTimeSchema,
  isPeriodOrdered,
  moneySchema,
  nameSchema,
  paginationQuerySchema,
  periodOrderIssue,
  searchSchema,
  sortOrderSchema,
  textSchema,
} from "./common.js";
import { newCustomerSchema } from "./customers.js";

export const DESCRIPTION_MAX_LENGTH = 500;
export const MAX_TRANSACTION_ATTACHMENTS = 5;
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
export const ATTACHMENT_EXTENSIONS = ["txt", "yaml", "yml", "json", "jpg", "jpeg", "png", "webp"] as const;
export const ATTACHMENT_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_BILLABLE_MINUTES = 1_000_000;

export const transactionTypeSchema = z.enum(["BUY", "SELL"]);
export const recordKindSchema = z.enum(["ASSET", "SERVICE"]);
export const serviceStatusSchema = z.enum(["IN_PROGRESS", "COMPLETED", "CANCELED"]);
export const servicePricingSchema = z.enum(["FIXED", "HOURLY"]);

const quantitySchema = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER);
const descriptionSchema = textSchema.trim().max(DESCRIPTION_MAX_LENGTH);

const billableMinutesSchema = z.number().int().min(1).max(MAX_BILLABLE_MINUTES);

const transactionFields = {
  gameId: idSchema,
  accountId: idSchema.optional(),
  serverId: idSchema.optional(),
  type: transactionTypeSchema,
  quantity: quantitySchema,
  total: moneySchema,
  occurredOn: isoDateTimeSchema,
  description: descriptionSchema.optional(),
};

const newServerSchema = z.strictObject(referenceFields);

const newAssetSchema = z.union([
  z.strictObject({ name: nameSchema, categoryId: idSchema }),
  z.strictObject({ ...referenceFields, categoryId: idSchema.optional() }),
]);

const createAssetFields = {
  ...transactionFields,
  assetId: idSchema.optional(),
  newAsset: newAssetSchema.optional(),
  newServer: newServerSchema.optional(),
  customerId: idSchema.optional(),
  newCustomer: newCustomerSchema.optional(),
};

export const createAssetTransactionSchema = z
  .strictObject({ recordKind: z.literal("ASSET").optional(), ...createAssetFields })
  .superRefine((value, context) => {
    if ((value.assetId === undefined) === (value.newAsset === undefined)) {
      context.addIssue({ code: "custom", path: ["assetId"], message: "Provide exactly one of assetId or newAsset" });
    }

    refineOneCustomer(value, context);
    refineOneServer(value, context);
  });

export const updateAssetTransactionSchema = z.strictObject({
  recordKind: z.literal("ASSET").optional(),
  ...transactionFields,
  assetId: idSchema,
  customerId: idSchema.optional(),
});

const newServiceSchema = z.union([
  z.strictObject({ name: nameSchema, serviceTypeId: idSchema }),
  z.strictObject({ ...referenceFields, serviceTypeId: idSchema.optional() }),
]);

const serviceFields = {
  recordKind: z.literal("SERVICE"),
  gameId: idSchema,
  accountId: idSchema.optional(),
  serverId: idSchema.optional(),
  status: serviceStatusSchema,
  pricing: servicePricingSchema,
  price: moneySchema,
  billableMinutes: billableMinutesSchema.optional(),
  startedAt: isoDateTimeSchema,
  completedAt: isoDateTimeSchema.optional(),
  description: descriptionSchema.optional(),
};

export const createServiceTransactionSchema = z
  .strictObject({
    ...serviceFields,
    serviceId: idSchema.optional(),
    newService: newServiceSchema.optional(),
    newServer: newServerSchema.optional(),
    customerId: idSchema.optional(),
    newCustomer: newCustomerSchema.optional(),
  })
  .superRefine((value, context) => {
    if ((value.serviceId === undefined) === (value.newService === undefined)) {
      context.addIssue({
        code: "custom",
        path: ["serviceId"],
        message: "Provide exactly one of serviceId or newService",
      });
    }

    refineServiceLifecycle(value, context);
    refineOneCustomer(value, context);
    refineOneServer(value, context);
  });

export const updateServiceTransactionSchema = z
  .strictObject({ ...serviceFields, serviceId: idSchema, customerId: idSchema.optional() })
  .superRefine(refineServiceLifecycle);

export const createTransactionSchema = z.discriminatedUnion("recordKind", [
  createAssetTransactionSchema,
  createServiceTransactionSchema,
]);

export const updateTransactionSchema = z.discriminatedUnion("recordKind", [
  updateAssetTransactionSchema,
  updateServiceTransactionSchema,
]);

export const transactionMediaSchema = z.object({
  id: z.string(),
  url: z.string(),
  filename: z.string(),
  mediaType: z.string(),
  byteSize: z.number().int().nullable(),
});

const relationSchema = z.object({ id: z.string(), name: z.string() });

export const assetTransactionSchema = z.object({
  id: z.string(),
  recordKind: z.literal("ASSET"),
  type: transactionTypeSchema,
  gameId: z.string(),
  accountId: z.string().nullable(),
  assetId: z.string(),
  serverId: z.string().nullable(),
  customerId: z.string().nullable(),
  quantity: z.number().int(),
  total: amountSchema,
  unitPrice: amountSchema,
  occurredOn: isoDateTimeSchema,
  description: z.string().nullable(),
  costOfSale: amountSchema.nullable(),
  profit: amountSchema.nullable(),
  createdAt: z.string(),
  asset: relationSchema,
  account: relationSchema.nullable(),
  server: relationSchema.nullable(),
  customer: relationSchema.nullable(),
  media: z.array(transactionMediaSchema).max(MAX_TRANSACTION_ATTACHMENTS),
});

export const serviceTransactionSchema = z.object({
  id: z.string(),
  recordKind: z.literal("SERVICE"),
  gameId: z.string(),
  accountId: z.string().nullable(),
  serverId: z.string().nullable(),
  customerId: z.string().nullable(),
  serviceId: z.string(),
  serviceTypeId: z.string(),
  serviceType: relationSchema.extend({ icon: categoryIconSchema }),
  name: z.string(),
  status: serviceStatusSchema,
  pricing: servicePricingSchema,
  price: amountSchema,
  billableMinutes: z.number().int().nullable(),
  startedAt: isoDateTimeSchema,
  completedAt: isoDateTimeSchema.nullable(),
  occurredOn: isoDateTimeSchema,
  calculatedTotal: amountSchema.nullable(),
  total: amountSchema.nullable(),
  profit: amountSchema.nullable(),
  description: z.string().nullable(),
  createdAt: z.string(),
  account: relationSchema.nullable(),
  server: relationSchema.nullable(),
  customer: relationSchema.nullable(),
  media: z.array(transactionMediaSchema).max(MAX_TRANSACTION_ATTACHMENTS),
});

export const transactionSchema = z.discriminatedUnion("recordKind", [assetTransactionSchema, serviceTransactionSchema]);

const transactionSortSchema = z.enum([
  "occurredOn",
  "type",
  "asset",
  "game",
  "account",
  "server",
  "customer",
  "quantity",
  "unitPrice",
  "total",
  "profit",
]);

const transactionListFilters = filtersSchema.extend({
  categoryId: categoryDrilldownIdsSchema,
  serviceTypeId: filterIdsSchema,
  recordKind: recordKindSchema.optional(),
  status: serviceStatusSchema.optional(),
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
  q: searchSchema,
  sort: transactionSortSchema.default("occurredOn"),
  order: sortOrderSchema.default("desc"),
});

export const transactionListQuerySchema = transactionListFilters
  .extend(paginationQuerySchema.shape)
  .refine(isPeriodOrdered, periodOrderIssue);

export const transactionLocationQuerySchema = transactionListFilters
  .extend({ pageSize: paginationQuerySchema.shape.pageSize })
  .refine(isPeriodOrdered, periodOrderIssue);

export const transactionLocationSchema = z.object({ page: z.number().int().min(1) });

export const transactionPageSchema = z.object({
  items: z.array(transactionSchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  total: z.number().int(),
});

export const assetTransactionPageSchema = transactionPageSchema.extend({ items: z.array(assetTransactionSchema) });

export const suggestionSchema = z
  .object({ gameId: z.string(), accountId: z.string().nullable(), serverId: z.string().nullable() })
  .nullable();

export type TransactionType = z.infer<typeof transactionTypeSchema>;
export type RecordKind = z.infer<typeof recordKindSchema>;
export type ServiceStatus = z.infer<typeof serviceStatusSchema>;
export type ServicePricing = z.infer<typeof servicePricingSchema>;
export type CreateAssetTransactionInput = z.infer<typeof createAssetTransactionSchema>;
export type UpdateAssetTransactionInput = z.infer<typeof updateAssetTransactionSchema>;
export type CreateServiceTransactionInput = z.infer<typeof createServiceTransactionSchema>;
export type UpdateServiceTransactionInput = z.infer<typeof updateServiceTransactionSchema>;
export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;
export type TransactionMediaDto = z.infer<typeof transactionMediaSchema>;
export type AssetTransactionDto = z.infer<typeof assetTransactionSchema>;
export type ServiceTransactionDto = z.infer<typeof serviceTransactionSchema>;
export type TransactionDto = z.infer<typeof transactionSchema>;
export type TransactionSort = z.infer<typeof transactionSortSchema>;
export type TransactionListQuery = z.infer<typeof transactionListQuerySchema>;
export type TransactionLocationQuery = z.infer<typeof transactionLocationQuerySchema>;
export type TransactionLocation = z.infer<typeof transactionLocationSchema>;
export type TransactionPage = z.infer<typeof transactionPageSchema>;
export type Suggestion = z.infer<typeof suggestionSchema>;

type AssetCustomerFields = { customerId?: string | undefined; newCustomer?: unknown };

function refineOneCustomer(value: AssetCustomerFields, context: z.RefinementCtx) {
  if (value.customerId !== undefined && value.newCustomer !== undefined) {
    context.addIssue({
      code: "custom",
      path: ["customerId"],
      message: "Provide at most one of customerId or newCustomer",
    });
  }
}

type ServerFields = { serverId?: string | undefined; newServer?: unknown };

function refineOneServer(value: ServerFields, context: z.RefinementCtx) {
  if (value.serverId !== undefined && value.newServer !== undefined) {
    context.addIssue({ code: "custom", path: ["serverId"], message: "Provide at most one of serverId or newServer" });
  }
}

type ServiceLifecycle = {
  status: z.infer<typeof serviceStatusSchema>;
  pricing: z.infer<typeof servicePricingSchema>;
  billableMinutes?: number | undefined;
  startedAt: string;
  completedAt?: string | undefined;
};

function refineServiceLifecycle(value: ServiceLifecycle, context: z.RefinementCtx) {
  const completed = value.status === "COMPLETED";

  if (value.pricing === "FIXED" && value.billableMinutes !== undefined) {
    context.addIssue({
      code: "custom",
      path: ["billableMinutes"],
      message: "Billable duration applies to hourly pricing only",
    });
  }

  if (value.pricing === "HOURLY" && completed && value.billableMinutes === undefined) {
    context.addIssue({
      code: "custom",
      path: ["billableMinutes"],
      message: "Billable duration is required to complete an hourly service",
    });
  }

  if (completed && value.completedAt === undefined) {
    context.addIssue({ code: "custom", path: ["completedAt"], message: "Completion time is required" });
  }

  if (!completed && value.completedAt !== undefined) {
    context.addIssue({
      code: "custom",
      path: ["completedAt"],
      message: "Only a completed service has a completion time",
    });
  }

  if (value.completedAt !== undefined && value.completedAt < value.startedAt) {
    context.addIssue({ code: "custom", path: ["completedAt"], message: "Completion must not be before the start" });
  }
}
