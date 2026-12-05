import { X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { useAccounts, useAssets, useCategories, useCustomers, useGames, useWorlds } from "@/hooks/use-catalog";
import { useFilters } from "@/hooks/use-filters";
import type { FilterKey } from "@/shared/filters/search";

const LABELS: Record<FilterKey, string> = {
  gameId: "Game",
  accountId: "Account",
  worldId: "World",
  categoryId: "Category",
  assetId: "Asset",
  customerId: "Customer",
};

export function FilterChips() {
  const { search, activeKeys, setFilter } = useFilters();
  const names = useNames();

  if (activeKeys.length === 0) {
    return null;
  }

  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Active filters">
      {activeKeys.map((key) => (
        <li key={key}>
          <Badge variant="outline" className="h-6 gap-1 pr-1">
            <span className="text-muted-foreground">{LABELS[key]}</span>
            <span>{names[key].get(search[key] ?? "") ?? "Unknown"}</span>
            <button
              type="button"
              aria-label={`Remove ${LABELS[key]} filter`}
              className="rounded-sm p-0.5 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => setFilter(key, undefined)}
            >
              <X className="size-3" />
            </button>
          </Badge>
        </li>
      ))}
    </ul>
  );
}

function useNames(): Record<FilterKey, Map<string, string>> {
  const lookup = (rows: { id: string; name: string }[] | undefined) =>
    new Map((rows ?? []).map(({ id, name }) => [id, name]));

  return {
    gameId: lookup(useGames().data),
    accountId: lookup(useAccounts().data),
    worldId: lookup(useWorlds().data),
    categoryId: lookup(useCategories().data),
    assetId: lookup(useAssets().data),
    customerId: lookup(useCustomers().data),
  };
}
