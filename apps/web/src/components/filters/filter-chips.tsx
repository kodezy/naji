import { X } from "lucide-react";
import { useTranslation } from "react-i18next";

import { FilterOptionLabel } from "@/components/filters/filter-option-label";
import { Badge } from "@/components/ui/badge";
import type { useCatalogFilters } from "@/hooks/use-catalog-filters";
import { parseIds } from "@/shared/filters/ids";
import { optionText } from "@/shared/filters/option-label";
import type { SecondaryFilterKey } from "@/shared/filters/search";

const LABEL_KEYS = {
  accountId: "account",
  serverId: "server",
  categoryId: "category",
  assetId: "asset",
  customerId: "customer",
  communityId: "community",
  recordKind: "recordKind",
  serviceCategoryId: "serviceCategory",
} as const;

type ChipFilters = Pick<ReturnType<typeof useCatalogFilters>, "search" | "options" | "setFilters">;

export function FilterChips({ keys, filters }: { keys: SecondaryFilterKey[]; filters: ChipFilters }) {
  const { t } = useTranslation("filters");
  const { search, options, setFilters } = filters;

  if (keys.length === 0) {
    return null;
  }

  return (
    <ul className="flex flex-wrap gap-1.5" aria-label={t("activeFilters")}>
      {keys.flatMap((key) => {
        const rows = new Map(options(key).map((option) => [option.id, option]));
        const ids = parseIds(search[key]);
        const filter = t(LABEL_KEYS[key]);

        return ids.map((id) => {
          const option = rows.get(id) ?? { id, name: t("unknown") };

          return (
            <li key={`${key}:${id}`} className="max-w-full">
              <Badge variant="outline" className="h-6 max-w-full gap-1 pr-1">
                <span className="text-muted-foreground">{filter}</span>
                <FilterOptionLabel option={option} />
                <button
                  type="button"
                  aria-label={t("removeFilter", { filter, name: optionText(option) })}
                  className="rounded-sm p-0.5 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => setFilters({ [key]: ids.filter((other) => other !== id) })}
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
