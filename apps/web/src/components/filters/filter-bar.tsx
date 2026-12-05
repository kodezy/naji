import { SlidersHorizontal } from "lucide-react";

import { FilterChips } from "@/components/filters/filter-chips";
import { FilterControls } from "@/components/filters/filter-controls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useFilters } from "@/hooks/use-filters";
import { useIsMobile } from "@/hooks/use-mobile";

export function FilterBar() {
  const { activeCount, hasPeriod, clear } = useFilters();
  const isMobile = useIsMobile();
  const canClear = activeCount > 0 || hasPeriod;

  if (isMobile) {
    return (
      <div className="basis-full empty:hidden">
        <FilterChips />
      </div>
    );
  }

  return (
    <>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline">
            <SlidersHorizontal />
            Filters
            {activeCount > 0 && <Badge>{activeCount}</Badge>}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="flex w-[26rem] flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            <FilterControls />
          </div>
          <Button variant="outline" size="sm" className="self-end" disabled={!canClear} onClick={clear}>
            Clear filters
          </Button>
        </PopoverContent>
      </Popover>
      <FilterChips />
      {canClear && (
        <Button variant="ghost" size="sm" onClick={clear}>
          Clear filters
        </Button>
      )}
    </>
  );
}
