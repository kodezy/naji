import { z } from "zod";

import { categoryIconSchema } from "./catalog.js";
import { filtersSchema } from "./common.js";

const amountSchema = z.string();

export const inventoryQuerySchema = filtersSchema.omit({ customerId: true });

export const inventoryStockSchema = z.object({
  accountId: z.string().nullable(),
  account: z.string().nullable(),
  worldId: z.string().nullable(),
  world: z.string().nullable(),
  quantity: z.number().int(),
  cost: amountSchema,
  averageCost: amountSchema.nullable(),
});

export const inventoryItemSchema = z.object({
  assetId: z.string(),
  name: z.string(),
  category: z.string(),
  categoryIcon: categoryIconSchema,
  game: z.string(),
  quantity: z.number().int(),
  cost: amountSchema,
  averageCost: amountSchema.nullable(),
  stocks: z.array(inventoryStockSchema),
});

export type InventoryQuery = z.infer<typeof inventoryQuerySchema>;
export type InventoryStock = z.infer<typeof inventoryStockSchema>;
export type InventoryItem = z.infer<typeof inventoryItemSchema>;
