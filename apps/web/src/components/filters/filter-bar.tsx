import { SlidersHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";

import { FilterChips } from "@/components/filters/filter-chips";
import { FilterControls } from "@/components/filters/filter-controls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useFilters } from "@/hooks/use-filters";
import { useIsMobile } from "@/hooks/use-mobile";
import { FILTER_KEYS, type FilterKey } from "@/shared/filters/search";

export function FilterBar({ keys = FILTER_KEYS }: { keys?: readonly FilterKey[] }) {
  const { t } = useTranslation("filters");
  const { activeKeys, hasPeriod, clear } = useFilters();
  const activeCount = activeKeys.filter((key) => keys.includes(key)).length;
  const isMobile = useIsMobile();
  const canClear = activeCount > 0 || hasPeriod;

  if (isMobile) {
    return (
      <div className="basis-full empty:hidden">
        <FilterChips keys={keys} />
      </div>
    );
  }

  return (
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
            <FilterControls keys={keys} />
          </div>
          <Button variant="outline" size="sm" className="self-end" disabled={!canClear} onClick={clear}>
            {t("clearFilters")}
          </Button>
        </PopoverContent>
      </Popover>
      <FilterChips keys={keys} />
      {canClear && (
        <Button variant="ghost" size="sm" onClick={clear}>
          {t("clearFilters")}
        </Button>
      )}
    </>
  );
}
