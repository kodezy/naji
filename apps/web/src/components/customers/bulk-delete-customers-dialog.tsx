import { type CustomerSummary, customersInUseDetailsSchema } from "@naji/schemas";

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
  const remove = useBulkDeleteCustomers();
  const noun = customers.length === 1 ? "customer" : "customers";

  async function confirm() {
    try {
      await remove.mutateAsync(customers.map(({ id }) => id));
      notifySuccess(`${customers.length} ${noun} deleted`);
      onDeleted();
    } catch (failure) {
      notifyError(describeFailure(failure, customers, noun));
    }

    onClose();
  }

  return (
    <ConfirmDialog
      open={open}
      title={`Delete ${customers.length} ${noun}?`}
      description="A customer with transactions cannot be deleted; if any selected customer has some, nothing is deleted."
      confirmLabel="Delete"
      pending={remove.isPending}
      onConfirm={confirm}
      onOpenChange={(next) => !next && onClose()}
    />
  );
}

function describeFailure(failure: unknown, customers: CustomerSummary[], noun: string): string {
  if (failure instanceof ApiRequestError && failure.code === "IN_USE") {
    const details = customersInUseDetailsSchema.safeParse(failure.details);
    const names = details.success
      ? customers.filter(({ id }) => details.data.customerIds.includes(id)).map(({ name }) => name)
      : [];

    return names.length > 0
      ? `Nothing was deleted: ${names.join(", ")} ${names.length === 1 ? "has" : "have"} transactions.`
      : "Nothing was deleted: some customers have transactions.";
  }

  return `Nothing was deleted: could not delete the ${noun}. Try again.`;
}
