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

export function FilterSheet() {
  const { activeCount, hasPeriod, clear } = useFilters();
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
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Filters</SheetTitle>
          <SheetDescription>Narrow the list by game, account, world, category, asset, or customer.</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-3 p-4">
          <FilterControls />
        </div>
        <SheetFooter>
          <Button variant="outline" disabled={activeCount === 0 && !hasPeriod} onClick={clear}>
            Clear filters
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
