import type { Filters } from "@naji/schemas";

export function anyOf(ids: string[] | undefined) {
  return ids ? { in: ids } : undefined;
}

export function filtersWhere({ gameId, accountId, worldId, categoryId, assetId }: Omit<Filters, "customerId">) {
  return {
    gameId: anyOf(gameId),
    accountId: anyOf(accountId),
    worldId: anyOf(worldId),
    assetId: anyOf(assetId),
    asset: categoryId ? { categoryId: anyOf(categoryId) } : undefined,
  };
}
