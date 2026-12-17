import type { Filters } from "@naji/schemas";

export function anyOf(ids: string[] | undefined) {
  return ids ? { in: ids } : undefined;
}

export function filtersWhere({
  gameId,
  accountId,
  serverId,
  categoryId,
  assetId,
}: Omit<Filters, "customerId" | "communityId">) {
  return {
    gameId: anyOf(gameId),
    accountId: anyOf(accountId),
    serverId: anyOf(serverId),
    assetId: anyOf(assetId),
    asset: categoryId ? { categoryId: anyOf(categoryId) } : undefined,
  };
}
