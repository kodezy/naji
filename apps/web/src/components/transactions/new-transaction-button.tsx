import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/shared/cn";

type NewTransactionButtonProps = { onClick: () => void; compact?: boolean };

export function NewTransactionButton({ onClick, compact = false }: NewTransactionButtonProps) {
  return (
    <Button aria-label="New transaction" className={cn(compact && "max-sm:px-2.5")} onClick={onClick}>
      <Plus />
      <span className={cn(compact && "max-sm:hidden")}>New transaction</span>
    </Button>
  );
}
