import { Pencil, Trash2 } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

type RowActionsProps = {
  name: string;
  onEdit: () => void;
  onDelete?: () => void;
  editRef?: Ref<HTMLButtonElement>;
  leading?: ReactNode;
};

export function RowActions({ name, onEdit, onDelete, editRef, leading }: RowActionsProps) {
  const { t } = useTranslation();

  return (
    <div className="flex justify-end gap-0.5">
      {leading}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            ref={editRef}
            variant="ghost"
            size="icon-sm"
            aria-label={t("rowActions.edit", { name })}
            onClick={(event) => {
              event.stopPropagation();
              onEdit();
            }}
          >
            <Pencil />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{t("edit")}</TooltipContent>
      </Tooltip>
      {onDelete ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("rowActions.delete", { name })}
              className="text-muted-foreground hover:text-destructive focus-visible:text-destructive"
              onClick={(event) => {
                event.stopPropagation();
                onDelete();
              }}
            >
              <Trash2 />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t("delete")}</TooltipContent>
        </Tooltip>
      ) : (
        <span aria-hidden="true" className="size-9 md:size-7" />
      )}
    </div>
  );
}
