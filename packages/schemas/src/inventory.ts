import { z } from "zod";

import { categoryIconSchema } from "./catalog.js";
import { amountSchema, filtersSchema } from "./common.js";

export const INVENTORY_COST_SCALE = 10;

export const inventoryQuerySchema = filtersSchema.omit({ customerId: true });

export const inventoryStockSchema = z.object({
  accountId: z.string().nullable(),
  account: z.string().nullable(),
  serverId: z.string().nullable(),
  server: z.string().nullable(),
  quantity: z.number().int(),
  cost: amountSchema,
  averageCost: amountSchema.nullable(),
});

export const inventoryAssetSchema = z.object({
  assetId: z.string(),
  name: z.string(),
  category: z.string(),
  categoryIcon: categoryIconSchema,
  gameId: z.string(),
  game: z.string(),
  quantity: z.number().int(),
  cost: amountSchema,
  averageCost: amountSchema.nullable(),
  stocks: z.array(inventoryStockSchema),
});

export type InventoryQuery = z.infer<typeof inventoryQuerySchema>;
export type InventoryStock = z.infer<typeof inventoryStockSchema>;
export type InventoryAsset = z.infer<typeof inventoryAssetSchema>;
