import {
  getPerformanceInputSchema,
  getPerformanceOutputSchema,
  getRankingInputSchema,
  getRankingOutputSchema,
  type RankingEntry,
  type RankingInput,
} from "@naji/schemas";

import type { PerformanceService } from "../../performance/performance.service.js";
import { defineTool, type RegisteredTool } from "./tool.js";

export function performanceTools(performance: PerformanceService): RegisteredTool[] {
  return [
    defineTool({
      name: "get_performance",
      title: "Get performance",
      effect: "read",
      description:
        "Returns performance for a period, covering trades and services. view summary gives totals, series gives buckets over time, services_overview counts services by status.",
      input: getPerformanceInputSchema,
      output: getPerformanceOutputSchema,
      run: async (user, input) => {
        if (input.view === "summary") {
          return performance.summary(user.id, input.query);
        }

        if (input.view === "series") {
          return performance.series(user.id, input.query);
        }

        return performance.servicesOverview(user.id, input.query);
      },
    }),
    defineTool({
      name: "get_ranking",
      title: "Get a ranking",
      effect: "read",
      description:
        "Returns the top entries of a period for one subject: customers, communities, assets, games, categories, services, or service_categories. Customers, communities, assets, games, and categories also take a metric (profit or sales); assets and categories also accept roi, whose value is a percentage.",
      input: getRankingInputSchema,
      output: getRankingOutputSchema,
      run: async (user, input) => ({ items: await ranking(performance, user.id, input) }),
    }),
  ];
}

function ranking(performance: PerformanceService, userId: string, input: RankingInput): Promise<RankingEntry[]> {
  switch (input.subject) {
    case "customers":
      return performance.topCustomers(userId, input.query);
    case "communities":
      return performance.topCommunities(userId, input.query);
    case "assets":
      return performance.topAssets(userId, input.query);
    case "games":
      return performance.topGames(userId, input.query);
    case "categories":
      return performance.topCategories(userId, input.query);
    case "services":
      return performance.topServices(userId, input.query);
    case "service_categories":
      return performance.topServiceCategories(userId, input.query);
  }
}
