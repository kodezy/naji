import { z } from "zod";

import { categoryIconSchema } from "./catalog.js";
import { amountSchema, filtersSchema, idSchema, isoDateTimeSchema } from "./common.js";

export const INVENTORY_COST_SCALE = 10;

export const STALLED_DAYS = 30;

export const inventoryQuerySchema = filtersSchema.omit({ customerId: true, communityId: true });

export const inventoryStockSchema = z.object({
  accountId: z.string().nullable(),
  account: z.string().nullable(),
  serverId: z.string().nullable(),
  server: z.string().nullable(),
  quantity: z.number().int().positive(),
  cost: amountSchema,
  averageCost: amountSchema,
});

export const inventoryAssetSchema = z.object({
  assetId: z.string(),
  name: z.string(),
  category: z.string(),
  categoryIcon: categoryIconSchema,
  gameId: z.string(),
  game: z.string(),
  quantity: z.number().int().positive(),
  cost: amountSchema,
  averageCost: amountSchema,
  idleDays: z.number().int().nonnegative(),
  stocks: z.array(inventoryStockSchema),
});

export const inventoryBalanceQuerySchema = z.object({
  accountId: idSchema.optional(),
  assetId: idSchema,
  occurredOn: isoDateTimeSchema.optional(),
  serverId: idSchema.optional(),
});

export const inventoryBalanceSchema = z.object({
  quantity: z.number().int().nonnegative(),
  quantityAtDate: z.number().int().nonnegative().optional(),
  cost: amountSchema,
  averageCost: amountSchema.nullable(),
  stocks: z.array(inventoryStockSchema),
});

export type InventoryQuery = z.infer<typeof inventoryQuerySchema>;
export type InventoryStock = z.infer<typeof inventoryStockSchema>;
export type InventoryAsset = z.infer<typeof inventoryAssetSchema>;
export type InventoryBalanceQuery = z.infer<typeof inventoryBalanceQuerySchema>;
export type InventoryBalance = z.infer<typeof inventoryBalanceSchema>;
