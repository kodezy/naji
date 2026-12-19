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
      className="flex min-h-11 flex-wrap items-center gap-2 border-b px-3 py-1"
    >
      <p aria-live="polite" className="tabular text-sm font-medium">
        {t("selection.selected", { count })}
      </p>
      <Button variant="outline" onClick={onClear}>
        <X />
        {t("selection.clear")}
      </Button>
      <Button variant="outline" className="text-destructive hover:text-destructive" onClick={onDelete}>
        <Trash2 />
        {t(`selection.${kind}.delete`, { count })}
      </Button>
    </div>
  );
}
