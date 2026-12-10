import { X } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Badge } from "@/components/ui/badge";
import { useAccounts, useAssets, useCategories, useCustomers, useGames, useWorlds } from "@/hooks/use-catalog";
import { useFilters } from "@/hooks/use-filters";
import { parseIds } from "@/shared/filters/ids";
import { withGameWhenShared } from "@/shared/filters/option-label";
import { FILTER_KEYS, type FilterKey } from "@/shared/filters/search";

const LABEL_KEYS: Record<FilterKey, "game" | "account" | "world" | "category" | "asset" | "customer"> = {
  gameId: "game",
  accountId: "account",
  worldId: "world",
  categoryId: "category",
  assetId: "asset",
  customerId: "customer",
};

export function FilterChips({ keys = FILTER_KEYS }: { keys?: readonly FilterKey[] }) {
  const { t } = useTranslation("filters");
  const { search, activeKeys: allActiveKeys, setFilters } = useFilters();
  const names = useNames();
  const activeKeys = allActiveKeys.filter((key) => keys.includes(key));

  if (activeKeys.length === 0) {
    return null;
  }

  return (
    <ul className="flex flex-wrap gap-1.5" aria-label={t("activeFilters")}>
      {activeKeys.flatMap((key) =>
        parseIds(search[key]).map((id) => {
          const name = names[key].get(id) ?? t("unknown");
          const filter = t(LABEL_KEYS[key]);

          return (
            <li key={`${key}:${id}`}>
              <Badge variant="outline" className="h-6 gap-1 pr-1">
                <span className="text-muted-foreground">{filter}</span>
                <span>{name}</span>
                <button
                  type="button"
                  aria-label={t("removeFilter", { filter, name })}
                  className="rounded-sm p-0.5 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => setFilters({ [key]: parseIds(search[key]).filter((other) => other !== id) })}
                >
                  <X className="size-3" />
                </button>
              </Badge>
            </li>
          );
        }),
      )}
    </ul>
  );
}

function useNames(): Record<FilterKey, Map<string, string>> {
  const games = useGames().data ?? [];
  const gameNames = new Map(games.map((game) => [game.id, game.name]));
  const lookup = (rows: { id: string; name: string; gameId?: string }[] | undefined) =>
    new Map(withGameWhenShared(rows ?? [], gameNames).map(({ id, name }) => [id, name]));

  return {
    gameId: lookup(games),
    accountId: lookup(useAccounts().data),
    worldId: lookup(useWorlds().data),
    categoryId: lookup(useCategories().data),
    assetId: lookup(useAssets().data),
    customerId: lookup(useCustomers().data),
  };
}
