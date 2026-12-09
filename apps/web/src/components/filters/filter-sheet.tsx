import { SlidersHorizontal } from "lucide-react";

import { FilterControls } from "@/components/filters/filter-controls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useFilters } from "@/hooks/use-filters";
import { useIsMobile } from "@/hooks/use-mobile";
import { FILTER_KEYS, type FilterKey } from "@/shared/filters/search";

export function FilterSheet({ keys = FILTER_KEYS }: { keys?: readonly FilterKey[] }) {
  const { activeKeys, hasPeriod, clear } = useFilters();
  const activeCount = activeKeys.filter((key) => keys.includes(key)).length;
  const isMobile = useIsMobile();

  if (!isMobile) {
    return null;
  }

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon" aria-label="Filters" className="relative">
          <SlidersHorizontal />
          {activeCount > 0 && (
            <Badge className="absolute -top-1.5 -right-1.5 h-4 min-w-4 justify-center px-1">{activeCount}</Badge>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full sm:w-full">
        <SheetHeader>
          <SheetTitle>Filters</SheetTitle>
          <SheetDescription>Narrow the list. Account, world, and asset follow the game.</SheetDescription>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
          <FilterControls keys={keys} />
        </div>
        <SheetFooter className="border-t">
          <Button variant="outline" disabled={activeCount === 0 && !hasPeriod} onClick={clear}>
            Clear filters
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
