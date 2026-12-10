import { type CustomerSummary, customersInUseDetailsSchema } from "@naji/schemas";
import { useTranslation } from "react-i18next";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useBulkDeleteCustomers } from "@/hooks/use-bulk-delete";
import { ApiRequestError } from "@/shared/api/client";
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
  const count = customers.length;

  async function confirm() {
    try {
      await remove.mutateAsync(customers.map(({ id }) => id));
      notifySuccess(t("bulkDeleted", { count }));
      onDeleted();
    } catch (failure) {
      notifyError(describeFailure(failure, customers, t));
    }

    onClose();
  }

  return (
    <ConfirmDialog
      open={open}
      title={t("bulkTitle", { count })}
      description={t("bulkDescription")}
      confirmLabel={common("delete")}
      pending={remove.isPending}
      onConfirm={confirm}
      onOpenChange={(next) => !next && onClose()}
    />
  );
}

function describeFailure(
  failure: unknown,
  customers: CustomerSummary[],
  t: ReturnType<typeof useTranslation<"customers">>["t"],
): string {
  if (failure instanceof ApiRequestError && failure.code === "IN_USE") {
    const details = customersInUseDetailsSchema.safeParse(failure.details);
    const names = details.success
      ? customers.filter(({ id }) => details.data.customerIds.includes(id)).map(({ name }) => name)
      : [];

    return names.length > 0 ? t("inUseNamed", { count: names.length, names: names.join(", ") }) : t("inUseSome");
  }

  return t("bulkFailed", { count: customers.length });
}
