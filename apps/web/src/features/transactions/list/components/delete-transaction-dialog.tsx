import type { TransactionDto } from "@naji/schemas";
import { useTranslation } from "react-i18next";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useDeleteTransaction } from "@/features/transactions/api/use-delete-transaction";
import { recordName } from "@/features/transactions/list/utils/record-name";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";
import { useFormat } from "@/shared/i18n/use-format";

type DeleteTransactionDialogProps = {
  transaction: TransactionDto | undefined;
  onClose: () => void;
};

export function DeleteTransactionDialog({ transaction, onClose }: DeleteTransactionDialogProps) {
  const { t } = useTranslation("transactions");
  const { t: common } = useTranslation("common");
  const { dateTime } = useFormat();
  const remove = useDeleteTransaction();

  async function confirm() {
    if (!transaction) {
      return;
    }

    try {
      await remove.mutateAsync(transaction.id);
      notifySuccess(t("deleted"));
    } catch {
      notifyError(t("deleteFailed"));
    }

    onClose();
  }

  return (
    <ConfirmDialog
      open={transaction !== undefined}
      title={t("deleteTitle")}
      description={
        transaction
          ? t("deleteDescription", {
              kind:
                transaction.recordKind === "SERVICE"
                  ? t("service")
                  : transaction.type === "BUY"
                    ? t("purchase")
                    : t("sale"),
              name: recordName(transaction),
              when: dateTime(transaction.occurredOn),
            })
          : ""
      }
      confirmLabel={common("delete")}
      pending={remove.isPending}
      onConfirm={confirm}
      onOpenChange={(open) => !open && onClose()}
    />
  );
}
