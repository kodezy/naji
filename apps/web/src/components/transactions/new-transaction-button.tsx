import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { cn } from "@/shared/cn";

type NewTransactionButtonProps = { onClick: () => void; compact?: boolean };

export function NewTransactionButton({ onClick, compact = false }: NewTransactionButtonProps) {
  const { t } = useTranslation("transactions");

  return (
    <Button aria-label={t("new")} className={cn(compact && "max-sm:px-2.5")} onClick={onClick}>
      <Plus />
      <span className={cn(compact && "max-sm:hidden")}>{t("new")}</span>
    </Button>
  );
}
