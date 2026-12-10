import { ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { cn } from "@/shared/cn";

type RowExpanderProps = {
  open: boolean;
  label: string;
  controls?: string;
  onToggle: () => void;
};

export function RowExpander({ open, label, controls, onToggle }: RowExpanderProps) {
  const { t } = useTranslation();

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={open ? t("rowExpander.hide", { label }) : t("rowExpander.show", { label })}
      aria-expanded={open}
      aria-controls={open ? controls : undefined}
      className={cn("text-muted-foreground hover:text-foreground", open && "bg-accent text-foreground")}
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
    >
      <ChevronRight
        className={cn("transition-transform duration-150 motion-reduce:transition-none", open && "rotate-90")}
      />
    </Button>
  );
}
