import type { TransactionDto } from "@naji/schemas";
import { useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useDeleteTransaction } from "@/hooks/use-delete-transaction";
import { ApiRequestError } from "@/shared/api/client";
import { formatDate } from "@/shared/format/date";

type DeleteTransactionDialogProps = {
  transaction: TransactionDto | undefined;
  onClose: () => void;
};

export function DeleteTransactionDialog({ transaction, onClose }: DeleteTransactionDialogProps) {
  const remove = useDeleteTransaction();
  const [error, setError] = useState<string>();

  function close() {
    setError(undefined);
    onClose();
  }

  async function confirm() {
    if (!transaction) {
      return;
    }

    try {
      await remove.mutateAsync(transaction.id);
      toast.success("Transaction deleted");
      close();
    } catch (failure) {
      setError(
        failure instanceof ApiRequestError && failure.code === "INSUFFICIENT_BALANCE"
          ? "Deleting this purchase would leave a later sale without enough balance. Edit or delete that sale first."
          : "Could not delete the transaction. Try again.",
      );
    }
  }

  return (
    <AlertDialog open={transaction !== undefined} onOpenChange={(open) => !open && close()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this transaction?</AlertDialogTitle>
          <AlertDialogDescription>
            {transaction
              ? `${transaction.type === "BUY" ? "Purchase" : "Sale"} of ${transaction.asset.name} on ${formatDate(transaction.occurredOn)}. Stock and profit are recalculated.`
              : ""}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <Button variant="destructive" disabled={remove.isPending} onClick={confirm}>
            Delete
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
