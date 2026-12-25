import { z } from "zod";

import { sessionUserSchema } from "./auth.js";
import {
  accountSchema,
  assetSchema,
  assetsQuerySchema,
  categorySchema,
  createAccountSchema,
  createAssetSchema,
  createCategorySchema,
  createGameSchema,
  createServerSchema,
  createServiceSchema,
  createServiceTypeSchema,
  gameSchema,
  serverSchema,
  serviceSchema,
  serviceTypeSchema,
  updateAccountSchema,
  updateAssetSchema,
  updateCategorySchema,
  updateGameSchema,
  updateServerSchema,
  updateServiceSchema,
  updateServiceTypeSchema,
} from "./catalog.js";
import { idSchema } from "./common.js";
import { updateCommunitySchema } from "./communities.js";
import { updateCustomerSchema } from "./customers.js";
import {
  assetRankingQuerySchema,
  performanceQuerySchema,
  rankingQuerySchema,
  seriesQuerySchema,
  seriesSchema,
  serviceRankingQuerySchema,
  servicesOverviewQuerySchema,
  servicesOverviewSchema,
  topAssetSchema,
  topCategorySchema,
  topCommunitySchema,
  topCustomerSchema,
  topGameSchema,
  topServiceCategorySchema,
  topServiceSchema,
  totalsSchema,
} from "./performance.js";
import { createTransactionSchema, updateTransactionSchema } from "./transactions.js";

export const MCP_SCOPES = ["mcp:read", "mcp:write", "mcp:delete"] as const;

export const mcpLevelSchema = z.enum(["read", "write", "delete"]);

export const getMeOutputSchema = z.object({
  user: sessionUserSchema,
  level: mcpLevelSchema,
  now: z.string(),
});

export const catalogKindSchema = z.enum(["game", "account", "server", "category", "service_type", "asset", "service"]);

export const recordIdInputSchema = z.object({ id: idSchema });

export const itemsOf = <T extends z.ZodType>(item: T) => z.object({ items: z.array(item) });

export const listCatalogInputSchema = assetsQuerySchema.extend({ kind: catalogKindSchema });

export const setGameReferenceInputSchema = z.object({ id: idSchema, referenceGameId: idSchema.nullable() });

export const getCatalogItemInputSchema = z.object({ kind: catalogKindSchema, id: idSchema });

export const catalogItemSchema = z.union([
  gameSchema,
  accountSchema,
  serverSchema,
  categorySchema,
  serviceTypeSchema,
  assetSchema,
  serviceSchema,
]);

export const getPerformanceInputSchema = z.discriminatedUnion("view", [
  z.object({ view: z.literal("summary"), query: performanceQuerySchema }),
  z.object({ view: z.literal("series"), query: seriesQuerySchema }),
  z.object({ view: z.literal("services_overview"), query: servicesOverviewQuerySchema }),
]);

export const getPerformanceOutputSchema = z.union([totalsSchema, seriesSchema, servicesOverviewSchema]);

export const getRankingInputSchema = z.discriminatedUnion("subject", [
  z.object({ subject: z.literal("customers"), query: rankingQuerySchema }),
  z.object({ subject: z.literal("communities"), query: rankingQuerySchema }),
  z.object({ subject: z.literal("assets"), query: assetRankingQuerySchema }),
  z.object({ subject: z.literal("games"), query: rankingQuerySchema }),
  z.object({ subject: z.literal("categories"), query: assetRankingQuerySchema }),
  z.object({ subject: z.literal("services"), query: serviceRankingQuerySchema }),
  z.object({ subject: z.literal("service_categories"), query: serviceRankingQuerySchema }),
]);

export const getRankingOutputSchema = itemsOf(
  z.union([
    topCustomerSchema,
    topCommunitySchema,
    topAssetSchema,
    topGameSchema,
    topCategorySchema,
    topServiceSchema,
    topServiceCategorySchema,
  ]),
);

export const createCatalogItemInputSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("game"), data: createGameSchema }),
  z.object({ kind: z.literal("account"), data: createAccountSchema }),
  z.object({ kind: z.literal("server"), data: createServerSchema }),
  z.object({ kind: z.literal("category"), data: createCategorySchema }),
  z.object({ kind: z.literal("service_type"), data: createServiceTypeSchema }),
  z.object({ kind: z.literal("asset"), data: createAssetSchema }),
  z.object({ kind: z.literal("service"), data: createServiceSchema }),
]);

export const updateCatalogItemInputSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("game"), id: idSchema, data: updateGameSchema }),
  z.object({ kind: z.literal("account"), id: idSchema, data: updateAccountSchema }),
  z.object({ kind: z.literal("server"), id: idSchema, data: updateServerSchema }),
  z.object({ kind: z.literal("category"), id: idSchema, data: updateCategorySchema }),
  z.object({ kind: z.literal("service_type"), id: idSchema, data: updateServiceTypeSchema }),
  z.object({ kind: z.literal("asset"), id: idSchema, data: updateAssetSchema }),
  z.object({ kind: z.literal("service"), id: idSchema, data: updateServiceSchema }),
]);

export const updateCustomerInputSchema = z.object({ id: idSchema, data: updateCustomerSchema });

export const updateCommunityInputSchema = z.object({ id: idSchema, data: updateCommunitySchema });

export const createTransactionInputSchema = z.object({
  idempotencyKey: z.uuid().optional(),
  data: createTransactionSchema,
});

export const updateTransactionInputSchema = z.object({ id: idSchema, data: updateTransactionSchema });

export const removedSchema = z.object({ removed: z.array(z.string()) });

export type McpLevel = z.infer<typeof mcpLevelSchema>;
export type CatalogKind = z.infer<typeof catalogKindSchema>;
export type CatalogItem = z.infer<typeof catalogItemSchema>;
export type RankingInput = z.infer<typeof getRankingInputSchema>;
export type RankingEntry = z.infer<typeof getRankingOutputSchema>["items"][number];
export type CreateCatalogItemInput = z.infer<typeof createCatalogItemInputSchema>;
export type UpdateCatalogItemInput = z.infer<typeof updateCatalogItemInputSchema>;

export function mcpLevel(scopes: readonly string[]): McpLevel | null {
  if (scopes.includes("mcp:delete")) {
    return "delete";
  }

  if (scopes.includes("mcp:write")) {
    return "write";
  }

  if (scopes.includes("mcp:read")) {
    return "read";
  }

  return null;
}
