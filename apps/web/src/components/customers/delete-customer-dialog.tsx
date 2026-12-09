import type { CustomerSummary } from "@naji/schemas";

import { describeCatalogError } from "@/components/catalog/catalog-error";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useDeleteCatalogItem } from "@/hooks/use-catalog-mutations";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";

type DeleteCustomerDialogProps = { customer: CustomerSummary | undefined; onClose: () => void };

export function DeleteCustomerDialog({ customer, onClose }: DeleteCustomerDialogProps) {
  const remove = useDeleteCatalogItem("customers");

  async function confirm() {
    if (!customer) {
      return;
    }

    try {
      await remove.mutateAsync(customer.id);
      notifySuccess("Customer deleted");
    } catch (failure) {
      notifyError(`Customer not deleted: ${describeCatalogError(failure, "customer")}`);
    }

    onClose();
  }

  return (
    <ConfirmDialog
      open={customer !== undefined}
      title={`Delete ${customer?.name ?? "this customer"}?`}
      description="A customer with transactions cannot be deleted. Its transactions keep working without it."
      confirmLabel="Delete"
      pending={remove.isPending}
      onConfirm={confirm}
      onOpenChange={(open) => !open && onClose()}
    />
  );
}
