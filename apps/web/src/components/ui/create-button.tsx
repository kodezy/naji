import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/shared/cn";

type CreateButtonProps = {
  label: string;
  onClick: () => void;
  compact?: boolean;
  className?: string;
};

export function CreateButton({ label, onClick, compact = false, className }: CreateButtonProps) {
  return (
    <Button aria-label={label} className={cn(compact && "max-sm:w-10", className)} onClick={onClick}>
      <Plus />
      <span className={compact ? "max-sm:hidden" : undefined}>{label}</span>
    </Button>
  );
}
