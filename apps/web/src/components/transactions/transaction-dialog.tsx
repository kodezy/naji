import type { TransactionDto } from "@naji/schemas";
import { useLayoutEffect, useRef, useState } from "react";

import { TransactionForm } from "@/components/transactions/transaction-form";
import { FormDialog } from "@/components/ui/form-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useSuggestion } from "@/hooks/use-transactions";

type TransactionDialogProps = {
  mode: "create" | "edit";
  transaction?: TransactionDto;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function TransactionDialog({ mode, transaction, open, onOpenChange }: TransactionDialogProps) {
  const suggestion = useSuggestion(open && mode === "create");
  const [dirty, setDirty] = useState(false);
  const opener = useRef<Element | null>(null);
  const ready = mode === "edit" || !suggestion.isPending;

  useLayoutEffect(() => {
    if (open) {
      opener.current = document.activeElement;
    }
  }, [open]);

  function closeNow() {
    setDirty(false);
    onOpenChange(false);
  }

  return (
    <FormDialog
      open={open}
      size="wide"
      dirty={dirty}
      title={mode === "edit" ? "Edit transaction" : "New transaction"}
      description={mode === "edit" ? "Change this transaction." : "Record a purchase or a sale."}
      hideDescription
      onOpenChange={(next) => (next ? onOpenChange(true) : closeNow())}
      onOpenAutoFocus={(event) => event.preventDefault()}
      onCloseAutoFocus={(event) => {
        event.preventDefault();

        if (opener.current instanceof HTMLElement) {
          opener.current.focus();
        }
      }}
    >
      {ready ? (
        <TransactionForm
          mode={mode}
          transaction={transaction}
          suggestion={suggestion.data}
          onDirtyChange={setDirty}
          onDone={closeNow}
        />
      ) : (
        <div className="flex flex-col gap-4 px-5 py-4">
          {Array.from({ length: 5 }, (_, index) => `field-${index}`).map((id) => (
            <Skeleton key={id} className="h-8 w-full" />
          ))}
        </div>
      )}
    </FormDialog>
  );
}
