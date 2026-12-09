import type { TransactionDto } from "@naji/schemas";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useDeleteTransaction } from "@/hooks/use-delete-transaction";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";
import { formatDateTime } from "@/shared/format/date";

type DeleteTransactionDialogProps = {
  transaction: TransactionDto | undefined;
  onClose: () => void;
};

export function DeleteTransactionDialog({ transaction, onClose }: DeleteTransactionDialogProps) {
  const remove = useDeleteTransaction();

  async function confirm() {
    if (!transaction) {
      return;
    }

    try {
      await remove.mutateAsync(transaction.id);
      notifySuccess("Transaction deleted");
    } catch {
      notifyError("Could not delete the transaction. Try again.");
    }

    onClose();
  }

  return (
    <ConfirmDialog
      open={transaction !== undefined}
      title="Delete this transaction?"
      description={
        transaction
          ? `${transaction.type === "BUY" ? "Purchase" : "Sale"} of ${transaction.asset.name} on ${formatDateTime(transaction.occurredOn)}. Stock and profit are recalculated.`
          : ""
      }
      confirmLabel="Delete"
      pending={remove.isPending}
      onConfirm={confirm}
      onOpenChange={(open) => !open && onClose()}
    />
  );
}
