import { z } from "zod";

import { sessionUserSchema } from "./auth.js";
import {
  accountSchema,
  assetSchema,
  assetsQuerySchema,
  categorySchema,
  gameSchema,
  serverSchema,
  serviceSchema,
  serviceTypeSchema,
} from "./catalog.js";
import { idSchema } from "./common.js";
import {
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

export const MCP_SCOPES = ["mcp:read", "mcp:write", "mcp:delete"] as const;

export const mcpLevelSchema = z.enum(["read", "write", "delete"]);

export type McpLevel = z.infer<typeof mcpLevelSchema>;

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

export const getMeOutputSchema = z.object({
  user: sessionUserSchema,
  level: mcpLevelSchema,
  now: z.string(),
});

export const catalogKindSchema = z.enum(["game", "account", "server", "category", "service_type", "asset", "service"]);

export type CatalogKind = z.infer<typeof catalogKindSchema>;

export const itemsOf = <T extends z.ZodType>(item: T) => z.object({ items: z.array(item) });

export const listCatalogInputSchema = assetsQuerySchema.extend({ kind: catalogKindSchema });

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
  z.object({ subject: z.literal("assets"), query: rankingQuerySchema }),
  z.object({ subject: z.literal("games"), query: rankingQuerySchema }),
  z.object({ subject: z.literal("categories"), query: rankingQuerySchema }),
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

export type CatalogItem = z.infer<typeof catalogItemSchema>;

export type RankingInput = z.infer<typeof getRankingInputSchema>;

export type RankingEntry = z.infer<typeof getRankingOutputSchema>["items"][number];
