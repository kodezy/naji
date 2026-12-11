import { X } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Badge } from "@/components/ui/badge";
import { useCatalogFilters } from "@/hooks/use-catalog-filters";
import { parseIds } from "@/shared/filters/ids";
import { withGameWhenShared } from "@/shared/filters/option-label";
import { FILTER_KEYS, type FilterKey } from "@/shared/filters/search";

const LABEL_KEYS: Record<FilterKey, "game" | "account" | "server" | "category" | "asset" | "customer"> = {
  gameId: "game",
  accountId: "account",
  serverId: "server",
  categoryId: "category",
  assetId: "asset",
  customerId: "customer",
};

export function FilterChips({ keys = FILTER_KEYS }: { keys?: readonly FilterKey[] }) {
  const { t } = useTranslation("filters");
  const { search, activeKeys: allActiveKeys, options, gameNames, change } = useCatalogFilters();
  const activeKeys = allActiveKeys.filter((key) => keys.includes(key));

  if (activeKeys.length === 0) {
    return null;
  }

  return (
    <ul className="flex flex-wrap gap-1.5" aria-label={t("activeFilters")}>
      {activeKeys.flatMap((key) => {
        const names = new Map(withGameWhenShared(options[key], gameNames).map(({ id, name }) => [id, name]));
        const ids = parseIds(search[key]);

        return ids.map((id) => {
          const name = names.get(id) ?? t("unknown");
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
                  onClick={() =>
                    change(
                      key,
                      ids.filter((other) => other !== id),
                    )
                  }
                >
                  <X className="size-3" />
                </button>
              </Badge>
            </li>
          );
        });
      })}
    </ul>
  );
}
