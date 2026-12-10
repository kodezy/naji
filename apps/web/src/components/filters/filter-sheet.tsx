import { SlidersHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";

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
  const { t } = useTranslation("filters");
  const { activeKeys, hasPeriod, clear } = useFilters();
  const activeCount = activeKeys.filter((key) => keys.includes(key)).length;
  const isMobile = useIsMobile();

  if (!isMobile) {
    return null;
  }

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon" aria-label={t("filters")} className="relative">
          <SlidersHorizontal />
          {activeCount > 0 && (
            <Badge className="absolute -top-1.5 -right-1.5 h-4 min-w-4 justify-center px-1">{activeCount}</Badge>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full sm:w-full">
        <SheetHeader>
          <SheetTitle>{t("filters")}</SheetTitle>
          <SheetDescription>{t("filtersHint")}</SheetDescription>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
          <FilterControls keys={keys} />
        </div>
        <SheetFooter className="border-t">
          <Button variant="outline" disabled={activeCount === 0 && !hasPeriod} onClick={clear}>
            {t("clearFilters")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
