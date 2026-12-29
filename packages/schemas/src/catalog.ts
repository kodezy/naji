import { z } from "zod";

import { hasField, idSchema, nameSchema, SEND_A_FIELD, searchSchema } from "./common.js";

export const CATEGORY_ICON_KEYS = [
  "package",
  "box",
  "boxes",
  "gem",
  "diamond",
  "coins",
  "circle-dollar-sign",
  "crown",
  "sword",
  "swords",
  "shield",
  "axe",
  "bow-arrow",
  "wand-sparkles",
  "scroll-text",
  "book-open",
  "flask-conical",
  "shirt",
  "footprints",
  "key-round",
  "handshake",
  "sparkles",
  "trending-up",
  "flame",
  "leaf",
  "fish",
  "paw-print",
  "egg",
  "feather",
  "skull",
  "ghost",
  "user-round",
  "castle",
  "map",
  "ticket",
  "gift",
  "tag",
] as const;

export const categoryIconSchema = z.enum(CATEGORY_ICON_KEYS);

export const createGameSchema = z.strictObject({
  name: nameSchema,
  reference: z.strictObject({ gameId: idSchema }).optional(),
});
export const updateGameSchema = z.strictObject({ name: nameSchema });

export const gameDeletionImpactSchema = z.object({
  accounts: z.int().nonnegative(),
  servers: z.int().nonnegative(),
  assets: z.int().nonnegative(),
  services: z.int().nonnegative(),
  transactions: z.int().nonnegative(),
});

export const deleteGameWithRecordsSchema = gameDeletionImpactSchema.extend({ name: nameSchema }).strict();

export const createAccountSchema = z.strictObject({ gameId: idSchema, name: nameSchema });
export const updateAccountSchema = z.strictObject({ name: nameSchema });

const referenceFields = { referenceId: idSchema };

export const createServerSchema = z.union([
  z.strictObject({ gameId: idSchema, name: nameSchema }),
  z.strictObject({ gameId: idSchema, ...referenceFields }),
]);
export const updateServerSchema = z.strictObject({ name: nameSchema });

export const createCategorySchema = z.strictObject({
  gameId: idSchema,
  name: nameSchema,
  icon: categoryIconSchema.optional(),
});
export const updateCategorySchema = z
  .strictObject({ name: nameSchema.optional(), icon: categoryIconSchema.optional() })
  .refine(hasField, SEND_A_FIELD);

export const createServiceCategorySchema = z.strictObject({
  gameId: idSchema,
  name: nameSchema,
  icon: categoryIconSchema.optional(),
});
export const updateServiceCategorySchema = updateCategorySchema;

export const deleteCategoryQuerySchema = z.strictObject({ moveTo: idSchema.optional() });

export const createAssetSchema = z.union([
  z.strictObject({ gameId: idSchema, categoryId: idSchema, name: nameSchema }),
  z.strictObject({ gameId: idSchema, ...referenceFields, categoryId: idSchema.optional() }),
]);
export const updateAssetSchema = z
  .strictObject({ categoryId: idSchema.optional(), name: nameSchema.optional() })
  .refine(hasField, SEND_A_FIELD);

export const createServiceSchema = z.union([
  z.strictObject({ gameId: idSchema, serviceCategoryId: idSchema, name: nameSchema }),
  z.strictObject({ gameId: idSchema, ...referenceFields, serviceCategoryId: idSchema.optional() }),
]);
export const updateServiceSchema = z
  .strictObject({ serviceCategoryId: idSchema.optional(), name: nameSchema.optional() })
  .refine(hasField, SEND_A_FIELD);

export const gameScopedQuerySchema = z.object({ gameId: idSchema.optional() });
export const assetsQuerySchema = gameScopedQuerySchema.extend({ q: searchSchema });

const referenceIdSchema = z.string().nullable();

export const gameSchema = z.object({ id: z.string(), name: z.string(), referenceId: referenceIdSchema });
export const accountSchema = z.object({ id: z.string(), gameId: z.string(), name: z.string() });
export const serverSchema = z.object({
  id: z.string(),
  gameId: z.string(),
  name: z.string(),
  referenceId: referenceIdSchema,
});
export const categorySchema = z.object({
  id: z.string(),
  gameId: z.string(),
  name: z.string(),
  icon: categoryIconSchema,
  referenceId: referenceIdSchema,
});
export const serviceCategorySchema = z.object({
  id: z.string(),
  gameId: z.string(),
  name: z.string(),
  icon: categoryIconSchema,
  referenceId: referenceIdSchema,
});
export const assetSchema = z.object({
  id: z.string(),
  gameId: z.string(),
  categoryId: z.string(),
  name: z.string(),
  referenceId: referenceIdSchema,
});
export const serviceSchema = z.object({
  id: z.string(),
  gameId: z.string(),
  serviceCategoryId: z.string(),
  name: z.string(),
  referenceId: referenceIdSchema,
});

export type CategoryIcon = z.infer<typeof categoryIconSchema>;
export type ReferenceInput = { referenceId: string };
export type GameReferenceInput = NonNullable<CreateGameInput["reference"]>;
export type DeleteCategoryQuery = z.infer<typeof deleteCategoryQuerySchema>;
export type CreateGameInput = z.infer<typeof createGameSchema>;
export type UpdateGameInput = z.infer<typeof updateGameSchema>;
export type GameDeletionImpact = z.infer<typeof gameDeletionImpactSchema>;
export type DeleteGameWithRecordsInput = z.infer<typeof deleteGameWithRecordsSchema>;
export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
export type CreateServerInput = z.infer<typeof createServerSchema>;
export type UpdateServerInput = z.infer<typeof updateServerSchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type CreateServiceCategoryInput = z.infer<typeof createServiceCategorySchema>;
export type UpdateServiceCategoryInput = z.infer<typeof updateServiceCategorySchema>;
export type CreateAssetInput = z.infer<typeof createAssetSchema>;
export type UpdateAssetInput = z.infer<typeof updateAssetSchema>;
export type CreateServiceInput = z.infer<typeof createServiceSchema>;
export type UpdateServiceInput = z.infer<typeof updateServiceSchema>;
export type GameScopedQuery = z.infer<typeof gameScopedQuerySchema>;
export type AssetsQuery = z.infer<typeof assetsQuerySchema>;
export type Game = z.infer<typeof gameSchema>;
export type Account = z.infer<typeof accountSchema>;
export type Server = z.infer<typeof serverSchema>;
export type Category = z.infer<typeof categorySchema>;
export type ServiceCategory = z.infer<typeof serviceCategorySchema>;
export type Asset = z.infer<typeof assetSchema>;
export type Service = z.infer<typeof serviceSchema>;
