import type { CustomerSummary } from "@naji/schemas";
import { useTranslation } from "react-i18next";

import { describeCatalogError } from "@/components/catalog/catalog-error";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useDeleteCatalogItem } from "@/hooks/use-catalog-mutations";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";

type DeleteCustomerDialogProps = { customer: CustomerSummary | undefined; onClose: () => void };

export function DeleteCustomerDialog({ customer, onClose }: DeleteCustomerDialogProps) {
  const { t } = useTranslation("customers");
  const { t: common } = useTranslation("common");
  const remove = useDeleteCatalogItem("customers");

  async function confirm() {
    if (!customer) {
      return;
    }

    try {
      await remove.mutateAsync(customer.id);
      notifySuccess(t("deleted"));
    } catch (failure) {
      notifyError(t("notDeleted", { reason: describeCatalogError(failure) }));
    }

    onClose();
  }

  return (
    <ConfirmDialog
      open={customer !== undefined}
      title={t("deleteTitle", { name: customer?.name ?? t("thisCustomer") })}
      description={t("deleteDescription")}
      confirmLabel={common("delete")}
      pending={remove.isPending}
      onConfirm={confirm}
      onOpenChange={(open) => !open && onClose()}
    />
  );
}
