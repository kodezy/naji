import { SlidersHorizontal } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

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

type FilterSheetProps = {
  activeCount: number;
  canClear: boolean;
  onClear: () => void;
  children: ReactNode;
};

export function FilterSheet({ activeCount, canClear, onClear, children }: FilterSheetProps) {
  const { t } = useTranslation("filters");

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
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">{children}</div>
        <SheetFooter className="border-t">
          <Button variant="outline" disabled={!canClear} onClick={onClear}>
            {t("clearFilters")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
