import type { CategoryIcon as CategoryIconKey } from "@naji/schemas";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CategoryIcon } from "@/components/values/category-icon";
import { useFormat } from "@/shared/i18n/use-format";

export type CategoryUsage = { loading: boolean; categoryIds: string[] };

type DeleteCategoryDialogProps = {
  noun: "category" | "serviceCategory";
  category: { id: string; name: string };
  destinations: { id: string; name: string; icon: CategoryIconKey }[];
  usage: CategoryUsage;
  pending: boolean;
  onConfirm: (moveTo?: string) => void;
  onClose: () => void;
};

export function DeleteCategoryDialog({
  noun,
  category,
  destinations,
  usage,
  pending,
  onConfirm,
  onClose,
}: DeleteCategoryDialogProps) {
  const { t } = useTranslation("catalog");
  const { t: common } = useTranslation("common");
  const { quantity } = useFormat();
  const [move, setMove] = useState<{ to: string; count: number }>();
  const count = move?.count ?? usage.categoryIds.filter((id) => id === category.id).length;
  const inUse = count > 0;
  const destination = destinations.find(({ id }) => id === move?.to);
  const canMove = inUse && destinations.length > 0;

  function description() {
    if (!inUse) {
      return t(`kinds.${noun}.deleteDescription`);
    }

    return t(canMove ? `kinds.${noun}.moveBeforeDelete` : `kinds.${noun}.nowhereToMove`, {
      count,
      quantity: quantity(count),
    });
  }

  return (
    <ConfirmDialog
      open
      title={t(`kinds.${noun}.deleteTitle`, { name: category.name })}
      description={description()}
      confirmLabel={canMove ? t("moveAndDelete") : common("delete")}
      confirmDisabled={usage.loading || (inUse && !destination)}
      pending={pending}
      onConfirm={() => onConfirm(destination?.id)}
      onOpenChange={(open) => !open && onClose()}
    >
      {canMove && (
        <Select value={destination?.id ?? ""} disabled={pending} onValueChange={(to) => setMove({ to, count })}>
          <SelectTrigger aria-label={t("moveDestination")} className="w-full min-w-0">
            <SelectValue placeholder={t("chooseCategory")} />
          </SelectTrigger>
          <SelectContent>
            {destinations.map(({ id, name, icon }) => (
              <SelectItem key={id} value={id}>
                <CategoryIcon icon={icon} />
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </ConfirmDialog>
  );
}
