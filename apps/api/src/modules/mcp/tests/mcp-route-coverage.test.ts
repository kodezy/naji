import { RequestMethod } from "@nestjs/common";
import { METHOD_METADATA, PATH_METADATA } from "@nestjs/common/constants";
import { ModulesContainer } from "@nestjs/core";
import { afterAll, describe, expect, it } from "vitest";

import { testApp } from "../../../../test/support/http.js";
import { MCP_TOOLS, type RegisteredTool } from "../tools/tool.js";

const CATALOG = ["games", "accounts", "servers", "categories", "service-categories", "assets", "services"];

const MAPPED: Record<string, string> = {
  "GET /api/me": "get_me",
  "GET /api/communities": "list_communities",
  "POST /api/communities": "create_community",
  "PATCH /api/communities/:id": "update_community",
  "DELETE /api/communities/:id": "delete_community",
  "GET /api/customers": "list_customers",
  "GET /api/customers/:id": "get_customer",
  "GET /api/customers/overview": "get_customers_overview",
  "POST /api/customers": "create_customer",
  "PATCH /api/customers/:id": "update_customer",
  "POST /api/customers/bulk-delete": "delete_customers",
  "GET /api/transactions": "list_transactions",
  "GET /api/transactions/:id": "get_transaction",
  "GET /api/transactions/suggestion": "get_transaction_suggestion",
  "POST /api/transactions": "create_transaction",
  "PATCH /api/transactions/:id": "update_transaction",
  "POST /api/transactions/bulk-delete": "delete_transactions",
  "GET /api/inventory": "list_inventory",
  "GET /api/inventory/balance": "get_stock_balance",
  "GET /api/performance/series": "get_performance",
  "GET /api/performance/summary": "get_performance",
  "GET /api/performance/services-overview": "get_performance",
  "GET /api/performance/top-assets": "get_ranking",
  "GET /api/performance/top-categories": "get_ranking",
  "GET /api/performance/top-communities": "get_ranking",
  "GET /api/performance/top-customers": "get_ranking",
  "GET /api/performance/top-games": "get_ranking",
  "GET /api/performance/top-service-categories": "get_ranking",
  "GET /api/performance/top-services": "get_ranking",
  "GET /api/reference/games": "search_reference",
  "GET /api/reference/games/:id/servers": "search_reference",
  "GET /api/reference/games/:id/services": "search_reference",
  "GET /api/reference/games/:id/assets": "search_reference",
  ...Object.fromEntries(
    CATALOG.flatMap((kind) => [
      [`GET /api/${kind}`, "list_catalog"],
      [`GET /api/${kind}/:id`, "get_catalog_item"],
      [`POST /api/${kind}`, "create_catalog_item"],
      [`PATCH /api/${kind}/:id`, "update_catalog_item"],
      [`DELETE /api/${kind}/:id`, "delete_catalog_item"],
    ]),
  ),
};

const EXCLUDED = new Set([
  "GET /api/transactions/:id/location",
  "GET /api/transactions/media-usage",
  "GET /api/transactions/:id/media/:mediaId",
  "POST /api/transactions/:id/media",
  "DELETE /api/transactions/:id/media/:mediaId",
  "DELETE /api/transactions/:id",
  "DELETE /api/customers/:id",
  "GET /api/customers/deletion-impact",
  "POST /api/customers/:id/delete-with-transactions",
  "GET /api/games/:id/deletion-impact",
  "POST /api/games/:id/delete-with-records",
  "POST /api/me/deletion-request",
  "POST /api/me/delete",
  "GET /api/connections",
  "DELETE /api/connections",
  "DELETE /api/connections/:clientId",
  "GET /api/export",
  "GET /api/health",
  "GET /api/realtime",
  "POST /api/mcp",
  "ALL /api/mcp",
]);

type Controller = { prototype: object };

function routesOf(modules: ModulesContainer): string[] {
  const routes: string[] = [];

  for (const module of modules.values()) {
    for (const wrapper of module.controllers.values()) {
      const controller = wrapper.metatype as Controller | null;

      if (!controller) {
        continue;
      }

      const base = Reflect.getMetadata(PATH_METADATA, controller) as string;

      for (const name of Object.getOwnPropertyNames(controller.prototype)) {
        const handler = (controller.prototype as Record<string, unknown>)[name];
        const method = typeof handler === "function" ? Reflect.getMetadata(METHOD_METADATA, handler) : undefined;

        if (method === undefined) {
          continue;
        }

        const path = Reflect.getMetadata(PATH_METADATA, handler as object) as string;
        const segments = ["api", ...base.split("/"), ...path.split("/")].filter((segment) => segment !== "");

        routes.push(`${RequestMethod[method]} /${segments.join("/")}`);
      }
    }
  }

  return routes;
}

describe("MCP route coverage", () => {
  const ready = testApp();

  afterAll(async () => {
    const { app } = await ready;

    await app.close();
  });

  async function discovered() {
    const { app } = await ready;

    return {
      routes: routesOf(app.get(ModulesContainer)),
      tools: new Set(app.get<RegisteredTool[]>(MCP_TOOLS).map((tool) => tool.name)),
    };
  }

  it("maps every HTTP route to a tool or lists it as excluded", async () => {
    const { routes } = await discovered();
    const uncovered = routes.filter((route) => !(route in MAPPED) && !EXCLUDED.has(route));

    expect(uncovered).toEqual([]);
  });

  it("only maps to tools that are registered", async () => {
    const { tools } = await discovered();
    const missing = [...new Set(Object.values(MAPPED))].filter((tool) => !tools.has(tool));

    expect(missing).toEqual([]);
  });

  it("has no tool outside the table", async () => {
    const { tools } = await discovered();
    const mapped = new Set([...Object.values(MAPPED), "get_me"]);

    expect([...tools].filter((tool) => !mapped.has(tool))).toEqual([]);
  });

  it("has no stale route in the table or the exclusions", async () => {
    const { routes } = await discovered();
    const known = new Set(routes);

    expect(Object.keys(MAPPED).filter((route) => !known.has(route))).toEqual([]);
    expect([...EXCLUDED].filter((route) => !known.has(route))).toEqual([]);
  });
});
