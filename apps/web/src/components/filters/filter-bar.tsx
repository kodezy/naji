import { SlidersHorizontal } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { FilterChips } from "@/components/filters/filter-chips";
import { FilterControls } from "@/components/filters/filter-controls";
import { FilterSheet } from "@/components/filters/filter-sheet";
import { GameScopeSelect } from "@/components/filters/game-scope-select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useCatalogFilters } from "@/hooks/use-catalog-filters";
import { useFilters } from "@/hooks/use-filters";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  BASE_FILTER_KEYS,
  type FilterKey,
  SECONDARY_FILTER_KEYS,
  type SecondaryFilterKey,
} from "@/shared/filters/search";

export function FilterBar({
  children,
  keys = BASE_FILTER_KEYS,
  recoverEmpty = false,
  gameClassName,
}: {
  children?: ReactNode;
  keys?: readonly (FilterKey | SecondaryFilterKey)[];
  recoverEmpty?: boolean;
  gameClassName?: string;
}) {
  const { t } = useTranslation("filters");
  const filters = useCatalogFilters({ reconcileUrl: true });
  const { hasPeriod, hasFilters, hasSecondaryFilters, clear, resetView } = useFilters();
  const secondaryKeys = SECONDARY_FILTER_KEYS.filter((key) => keys.includes(key));
  const activeKeys = filters.activeKeys.filter((key) => secondaryKeys.includes(key));
  const activeCount = activeKeys.length;
  const isMobile = useIsMobile();
  const canClear = activeCount > 0 || hasPeriod;
  const showRecovery = recoverEmpty && hasFilters;
  const clearLabel = t(showRecovery && !hasSecondaryFilters ? "clearGame" : "clearFilters");
  const onClear = showRecovery ? resetView : clear;

  return (
    <>
      <GameScopeSelect {...filters} className={gameClassName} />
      {children}
      {isMobile ? (
        <>
          <FilterSheet activeCount={activeCount} canClear={canClear} onClear={clear}>
            <FilterControls keys={secondaryKeys} filters={filters} />
          </FilterSheet>
          {showRecovery && (
            <Button variant="ghost" size="sm" onClick={onClear}>
              {clearLabel}
            </Button>
          )}
          <div className="basis-full empty:hidden">
            <FilterChips keys={activeKeys} filters={filters} />
          </div>
        </>
      ) : (
        <>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline">
                <SlidersHorizontal />
                {t("filters")}
                {activeCount > 0 && <Badge>{activeCount}</Badge>}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="flex w-[26rem] flex-col gap-3">
              <div className="grid grid-cols-2 gap-2">
                <FilterControls keys={secondaryKeys} filters={filters} />
              </div>
              <Button variant="outline" size="sm" className="self-end" disabled={!canClear} onClick={clear}>
                {t("clearFilters")}
              </Button>
            </PopoverContent>
          </Popover>
          <FilterChips keys={activeKeys} filters={filters} />
          {(showRecovery || canClear) && (
            <Button variant="ghost" size="sm" onClick={onClear}>
              {clearLabel}
            </Button>
          )}
        </>
      )}
    </>
  );
}
