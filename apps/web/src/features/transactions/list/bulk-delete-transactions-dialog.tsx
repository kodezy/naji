import { useTranslation } from "react-i18next";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useBulkDeleteTransactions } from "@/features/transactions/api/use-bulk-delete-transactions";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";

type BulkDeleteTransactionsDialogProps = { ids: string[]; open: boolean; onClose: () => void; onDeleted: () => void };

export function BulkDeleteTransactionsDialog({ ids, open, onClose, onDeleted }: BulkDeleteTransactionsDialogProps) {
  const { t } = useTranslation("transactions");
  const { t: common } = useTranslation("common");
  const remove = useBulkDeleteTransactions();
  const count = ids.length;

  async function confirm() {
    try {
      await remove.mutateAsync(ids);
      notifySuccess(t("bulkDeleted", { count }));
      onDeleted();
    } catch {
      notifyError(t("bulkFailed", { count }));
    }

    onClose();
  }

  return (
    <ConfirmDialog
      open={open}
      title={t("bulkTitle", { count })}
      description={t("bulkRecalc")}
      confirmLabel={common("delete")}
      pending={remove.isPending}
      onConfirm={confirm}
      onOpenChange={(next) => !next && onClose()}
    />
  );
}
