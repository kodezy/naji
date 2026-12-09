import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useBulkDeleteTransactions } from "@/hooks/use-bulk-delete";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";

type BulkDeleteTransactionsDialogProps = { ids: string[]; open: boolean; onClose: () => void; onDeleted: () => void };

export function BulkDeleteTransactionsDialog({ ids, open, onClose, onDeleted }: BulkDeleteTransactionsDialogProps) {
  const remove = useBulkDeleteTransactions();
  const noun = ids.length === 1 ? "transaction" : "transactions";

  async function confirm() {
    try {
      await remove.mutateAsync(ids);
      notifySuccess(`${ids.length} ${noun} deleted`);
      onDeleted();
    } catch {
      notifyError(`Nothing was deleted: could not delete the ${noun}. Try again.`);
    }

    onClose();
  }

  return (
    <ConfirmDialog
      open={open}
      title={`Delete ${ids.length} ${noun}?`}
      description="Stock and profit are recalculated."
      confirmLabel="Delete"
      pending={remove.isPending}
      onConfirm={confirm}
      onOpenChange={(next) => !next && onClose()}
    />
  );
}
