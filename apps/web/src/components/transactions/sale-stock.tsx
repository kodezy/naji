import type { InventoryStock } from "@naji/schemas";
import { ChevronRight, TriangleAlert } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { useFormat } from "@/shared/i18n/use-format";

export type SaleStockStatus = {
  loading: boolean;
  available: number | undefined;
  excess: number;
  elsewhere: InventoryStock[];
};

export function SaleStock({ stock, onSelect }: { stock: SaleStockStatus; onSelect: (stock: InventoryStock) => void }) {
  const { t } = useTranslation("transactions");
  const { quantity: formatQuantity } = useFormat();

  if (!stock.loading && stock.available === undefined) {
    return null;
  }

  return (
    <div className="col-span-2 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
      <span role="status" className="inline-flex items-center gap-1.5">
        {stock.excess > 0 && <TriangleAlert aria-hidden="true" className="size-4 shrink-0 text-loss" />}
        {stock.loading
          ? t("checkingStock")
          : stock.excess > 0
            ? t("stockAtZeroCost", { value: formatQuantity(stock.excess) })
            : t("availableStock", { count: stock.available, value: formatQuantity(stock.available ?? 0) })}
      </span>
      {stock.elsewhere.length > 0 && (
        <>
          <span aria-hidden="true">·</span>
          <StockLocations stocks={stock.elsewhere} onSelect={onSelect} />
        </>
      )}
    </div>
  );
}

function StockLocations({ stocks, onSelect }: { stocks: InventoryStock[]; onSelect: (stock: InventoryStock) => void }) {
  const { t } = useTranslation("transactions");
  const { quantity: formatQuantity } = useFormat();
  const isMobile = useIsMobile();
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const selection = useRef<InventoryStock | undefined>(undefined);

  function selectLocation(stock: InventoryStock) {
    selection.current = stock;
    setOpen(false);
  }

  function restoreFocus(event: Event) {
    if (selection.current) {
      event.preventDefault();
      const stock = selection.current;

      selection.current = undefined;
      onSelect(stock);
    }
  }

  const trigger = (
    <Button type="button" variant="link" size="xs" className="h-auto min-h-6 shrink p-0 text-left whitespace-normal">
      {t("viewStockLocations", { count: stocks.length, value: formatQuantity(stocks.length) })}
    </Button>
  );
  const locations = (
    <ul className="min-h-0 divide-y overflow-y-auto px-2">
      {stocks.map((stock) => (
        <li key={JSON.stringify([stock.accountId, stock.serverId])}>
          <Button
            type="button"
            variant="ghost"
            className="h-auto min-h-11 w-full justify-start py-1.5 text-left whitespace-normal md:min-h-9"
            onClick={() => selectLocation(stock)}
          >
            <span className="min-w-0 flex-1 wrap-anywhere">
              {stock.account ?? t("noAccount")} · {stock.server ?? t("noServer")}
            </span>
            <span className="shrink-0 tabular-nums">
              {t("availableStock", { count: stock.quantity, value: formatQuantity(stock.quantity) })}
            </span>
            <ChevronRight aria-hidden="true" className="size-3 text-muted-foreground" />
          </Button>
        </li>
      ))}
    </ul>
  );

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>{trigger}</SheetTrigger>
        <SheetContent
          side="bottom"
          className="max-h-[75dvh] gap-0 rounded-t-xl pb-[env(safe-area-inset-bottom)]"
          aria-describedby={undefined}
          onCloseAutoFocus={restoreFocus}
        >
          <SheetHeader>
            <SheetTitle>{t("stockLocations")}</SheetTitle>
          </SheetHeader>
          {locations}
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align="start"
        className="flex w-80 max-w-(--radix-popover-content-available-width) flex-col p-0"
        aria-labelledby={titleId}
        onCloseAutoFocus={restoreFocus}
      >
        <h2 id={titleId} className="border-b px-3 py-2 text-sm font-semibold">
          {t("stockLocations")}
        </h2>
        {locations}
      </PopoverContent>
    </Popover>
  );
}
