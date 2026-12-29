import type { CustomerSummary } from "@naji/schemas";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useBulkDeleteCustomers, useCustomerDeletionImpact } from "@/features/customers/api/use-customer-deletion";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";

type BulkDeleteCustomersDialogProps = {
  customers: CustomerSummary[];
  open: boolean;
  onClose: () => void;
  onDeleted: () => void;
};

export function BulkDeleteCustomersDialog({ customers, open, onClose, onDeleted }: BulkDeleteCustomersDialogProps) {
  const { t } = useTranslation("customers");
  const { t: common } = useTranslation("common");
  const remove = useBulkDeleteCustomers();
  const ids = customers.map(({ id }) => id);
  const count = ids.length;
  const impact = useCustomerDeletionImpact(ids, open);
  const ready = impact.isSuccess && !impact.isFetching;
  const transactions = impact.data?.transactions ?? 0;

  async function confirm() {
    if (!ready) {
      return;
    }

    try {
      await remove.mutateAsync(ids);
      notifySuccess(t("bulkDeleted", { count }));
      onDeleted();
      onClose();
    } catch {
      notifyError(t("bulkFailed", { count }));
    }
  }

  const description = impact.isError
    ? t("deletionImpactFailed")
    : !ready
      ? t("deletionImpactLoading")
      : transactions > 0
        ? t("keepTransactions", { count: transactions })
        : t("bulkDescription");

  return (
    <ConfirmDialog
      open={open}
      title={t("bulkTitle", { count })}
      description={description}
      confirmLabel={common("delete")}
      confirmDisabled={!ready}
      pending={remove.isPending}
      onConfirm={confirm}
      onOpenChange={(next) => !next && onClose()}
    >
      {impact.isError && (
        <Button variant="outline" onClick={() => impact.refetch()}>
          {t("tryAgain")}
        </Button>
      )}
    </ConfirmDialog>
  );
}
