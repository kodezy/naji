import { z } from "zod";

import {
  hasField,
  idSchema,
  nameSchema,
  type ReferenceLocale,
  referenceLocaleSchema,
  SEND_A_FIELD,
  searchSchema,
  uniqueIdsSchema,
} from "./common.js";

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
  reference: z.strictObject({ gameId: idSchema, serverIds: uniqueIdsSchema, locale: referenceLocaleSchema }).optional(),
});
export const updateGameSchema = z.strictObject({ name: nameSchema });

export const linkGameSchema = z.strictObject({ gameId: idSchema });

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

export const referenceFields = { referenceId: idSchema, locale: referenceLocaleSchema };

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

export const createServiceTypeSchema = z.strictObject({
  gameId: idSchema,
  name: nameSchema,
  icon: categoryIconSchema.optional(),
});
export const updateServiceTypeSchema = updateCategorySchema;

export const createAssetSchema = z.union([
  z.strictObject({ gameId: idSchema, categoryId: idSchema, name: nameSchema }),
  z.strictObject({ gameId: idSchema, ...referenceFields, categoryId: idSchema.optional() }),
]);
export const updateAssetSchema = z
  .strictObject({ categoryId: idSchema.optional(), name: nameSchema.optional() })
  .refine(hasField, SEND_A_FIELD);

export const createServiceSchema = z.union([
  z.strictObject({ gameId: idSchema, serviceTypeId: idSchema, name: nameSchema }),
  z.strictObject({ gameId: idSchema, ...referenceFields, serviceTypeId: idSchema.optional() }),
]);
export const updateServiceSchema = z
  .strictObject({ serviceTypeId: idSchema.optional(), name: nameSchema.optional() })
  .refine(hasField, SEND_A_FIELD);

export const gameScopedQuerySchema = z.object({ gameId: idSchema.optional() });
export const assetsQuerySchema = gameScopedQuerySchema.extend({ q: searchSchema });

const referenceIdSchema = z.string().nullable();

export const gameSchema = z.object({ id: z.string(), name: z.string(), referenceId: referenceIdSchema });
export const linkedGameSchema = z.object({ game: gameSchema, attached: z.int().nonnegative() });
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
export const serviceTypeSchema = z.object({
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
  serviceTypeId: z.string(),
  name: z.string(),
  referenceId: referenceIdSchema,
});

export type CategoryIcon = z.infer<typeof categoryIconSchema>;
export type ReferenceInput = { referenceId: string; locale: ReferenceLocale };
export type GameReferenceInput = NonNullable<CreateGameInput["reference"]>;
export type CreateGameInput = z.infer<typeof createGameSchema>;
export type UpdateGameInput = z.infer<typeof updateGameSchema>;
export type LinkGameInput = z.infer<typeof linkGameSchema>;
export type LinkedGame = z.infer<typeof linkedGameSchema>;
export type GameDeletionImpact = z.infer<typeof gameDeletionImpactSchema>;
export type DeleteGameWithRecordsInput = z.infer<typeof deleteGameWithRecordsSchema>;
export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
export type CreateServerInput = z.infer<typeof createServerSchema>;
export type UpdateServerInput = z.infer<typeof updateServerSchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type CreateServiceTypeInput = z.infer<typeof createServiceTypeSchema>;
export type UpdateServiceTypeInput = z.infer<typeof updateServiceTypeSchema>;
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
export type ServiceType = z.infer<typeof serviceTypeSchema>;
export type Asset = z.infer<typeof assetSchema>;
export type Service = z.infer<typeof serviceSchema>;
