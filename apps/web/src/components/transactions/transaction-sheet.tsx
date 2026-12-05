import type { TransactionDto } from "@naji/schemas";
import { useLayoutEffect, useRef, useState } from "react";

import { TransactionForm } from "@/components/transactions/transaction-form";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useIsMobile } from "@/hooks/use-mobile";
import { useSuggestion } from "@/hooks/use-transactions";

type TransactionSheetProps = {
  mode: "create" | "edit";
  transaction?: TransactionDto;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function TransactionSheet({ mode, transaction, open, onOpenChange }: TransactionSheetProps) {
  const isMobile = useIsMobile();
  const suggestion = useSuggestion(open && mode === "create");
  const [dirty, setDirty] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const opener = useRef<Element | null>(null);
  const ready = mode === "edit" || !suggestion.isPending;

  useLayoutEffect(() => {
    if (open) {
      opener.current = document.activeElement;
    }
  }, [open]);

  function requestChange(next: boolean) {
    if (!next && dirty) {
      setConfirming(true);

      return;
    }

    onOpenChange(next);
  }

  function closeNow() {
    setConfirming(false);
    setDirty(false);
    onOpenChange(false);
  }

  return (
    <>
      <Sheet open={open} onOpenChange={requestChange}>
        <SheetContent
          side={isMobile ? "bottom" : "right"}
          className={isMobile ? "h-full" : undefined}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => {
            event.preventDefault();

            if (opener.current instanceof HTMLElement) {
              opener.current.focus();
            }
          }}
        >
          <SheetHeader>
            <SheetTitle>{mode === "edit" ? "Edit transaction" : "New transaction"}</SheetTitle>
            <SheetDescription className="sr-only">
              {mode === "edit" ? "Change the details of this transaction." : "Record a purchase or a sale."}
            </SheetDescription>
          </SheetHeader>
          {ready ? (
            <TransactionForm
              mode={mode}
              transaction={transaction}
              suggestion={suggestion.data}
              onDirtyChange={setDirty}
              onCancel={() => requestChange(false)}
              onDone={closeNow}
            />
          ) : (
            <div className="flex flex-col gap-4 px-5 py-4">
              {Array.from({ length: 5 }, (_, index) => `field-${index}`).map((id) => (
                <Skeleton key={id} className="h-8 w-full" />
              ))}
            </div>
          )}
        </SheetContent>
      </Sheet>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard changes?</AlertDialogTitle>
            <AlertDialogDescription>What you entered in this transaction will be lost.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction onClick={closeNow}>Discard</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
