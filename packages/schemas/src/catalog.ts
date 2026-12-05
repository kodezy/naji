import { z } from "zod";

const nameSchema = z.string().trim().min(1).max(100);

export const createGameSchema = z.strictObject({ name: nameSchema });
export const updateGameSchema = z.strictObject({ name: nameSchema });
export const setCurrencySchema = z.strictObject({ assetId: z.string().min(1) });

export const createAccountSchema = z.strictObject({ gameId: z.string().min(1), name: nameSchema });
export const updateAccountSchema = z.strictObject({ name: nameSchema });

export const createWorldSchema = z.strictObject({ gameId: z.string().min(1), name: nameSchema });
export const updateWorldSchema = z.strictObject({ name: nameSchema });

export const createCategorySchema = z.strictObject({ name: nameSchema });
export const updateCategorySchema = z.strictObject({ name: nameSchema });

export const createAssetSchema = z.strictObject({
  gameId: z.string().min(1),
  categoryId: z.string().min(1),
  name: nameSchema,
});
export const updateAssetSchema = z.strictObject({
  categoryId: z.string().min(1).optional(),
  name: nameSchema.optional(),
});

export const gameScopedQuerySchema = z.object({ gameId: z.string().min(1).optional() });
export const assetsQuerySchema = gameScopedQuerySchema.extend({ q: z.string().trim().min(1).optional() });

export const gameSchema = z.object({
  id: z.string(),
  name: z.string(),
  currencyAssetId: z.string().nullable(),
});
export const accountSchema = z.object({ id: z.string(), gameId: z.string(), name: z.string() });
export const worldSchema = z.object({ id: z.string(), gameId: z.string(), name: z.string() });
export const categorySchema = z.object({ id: z.string(), name: z.string() });
export const assetSchema = z.object({
  id: z.string(),
  gameId: z.string(),
  categoryId: z.string(),
  name: z.string(),
  isCurrency: z.boolean(),
});

export type CreateGameInput = z.infer<typeof createGameSchema>;
export type UpdateGameInput = z.infer<typeof updateGameSchema>;
export type SetCurrencyInput = z.infer<typeof setCurrencySchema>;
export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type UpdateAccountInput = z.infer<typeof updateAccountSchema>;
export type CreateWorldInput = z.infer<typeof createWorldSchema>;
export type UpdateWorldInput = z.infer<typeof updateWorldSchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type CreateAssetInput = z.infer<typeof createAssetSchema>;
export type UpdateAssetInput = z.infer<typeof updateAssetSchema>;
export type GameScopedQuery = z.infer<typeof gameScopedQuerySchema>;
export type AssetsQuery = z.infer<typeof assetsQuerySchema>;
export type Game = z.infer<typeof gameSchema>;
export type Account = z.infer<typeof accountSchema>;
export type World = z.infer<typeof worldSchema>;
export type Category = z.infer<typeof categorySchema>;
export type Asset = z.infer<typeof assetSchema>;
