import { Trash2, X } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";

type SelectionBarProps = { count: number; kind: "customer" | "transaction"; onDelete: () => void; onClear: () => void };

export function SelectionBar({ count, kind, onDelete, onClear }: SelectionBarProps) {
  const { t } = useTranslation();

  return (
    <div
      role="toolbar"
      aria-label={t(`selection.${kind}.toolbar`)}
      className="flex min-h-11 items-center gap-2 border-b px-3 py-1"
    >
      <p aria-live="polite" className="tabular mr-auto text-sm font-medium whitespace-nowrap">
        {t("selection.selected", { count })}
      </p>
      <Button variant="outline" onClick={onClear}>
        <X />
        <span aria-hidden="true" className="md:hidden">
          {t("selection.clearShort")}
        </span>
        <span className="sr-only md:not-sr-only">{t("selection.clear")}</span>
      </Button>
      <Button variant="outline" className="text-destructive hover:text-destructive" onClick={onDelete}>
        <Trash2 />
        <span aria-hidden="true" className="md:hidden">
          {t("selection.deleteShort", { count })}
        </span>
        <span className="sr-only md:not-sr-only">{t(`selection.${kind}.delete`, { count })}</span>
      </Button>
    </div>
  );
}
