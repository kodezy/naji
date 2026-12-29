import type { CustomerSummary } from "@naji/schemas";
import { useId, useState } from "react";
import { Trans, useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { useCustomerDeletionImpact, useDeleteCustomer } from "@/features/customers/api/use-customer-deletion";
import { ApiRequestError } from "@/shared/api/client";
import { describeApiError } from "@/shared/api/describe-error";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";

type DeleteCustomerDialogProps = { customer: CustomerSummary; onClose: () => void };

export function DeleteCustomerDialog({ customer, onClose }: DeleteCustomerDialogProps) {
  const { t } = useTranslation("customers");
  const { t: common } = useTranslation("common");
  const { id, name } = customer;
  const impact = useCustomerDeletionImpact([id], true);
  const remove = useDeleteCustomer();
  const optionsId = useId();
  const nameId = useId();
  const [deleteTransactions, setDeleteTransactions] = useState(false);
  const [typedName, setTypedName] = useState("");
  const ready = impact.isSuccess && !impact.isFetching;
  const transactions = impact.data?.transactions ?? 0;
  const withTransactions = deleteTransactions && transactions > 0;

  async function confirm() {
    if (!ready || (withTransactions && typedName.trim() !== name)) {
      return;
    }

    try {
      await remove.mutateAsync({
        id,
        confirmation: withTransactions ? { ...impact.data, name: typedName } : undefined,
      });
      notifySuccess(withTransactions ? t("deletedWithTransactions") : t("deleted"));
      onClose();
    } catch (failure) {
      const changed = failure instanceof ApiRequestError && failure.code === "CONFLICT";

      notifyError(changed ? t("deletionChanged") : t("notDeleted", { reason: describeApiError(failure) }));

      if (changed) {
        onClose();
      }
    }
  }

  function description() {
    if (impact.isError) {
      return t("deletionImpactFailed");
    }

    if (!impact.data) {
      return t("deletionImpactLoading");
    }

    if (withTransactions) {
      return (
        <Trans
          t={t}
          i18nKey="deleteTransactionsImpact"
          count={transactions}
          values={{ games: t("gameCount", { count: impact.data.games }) }}
          components={{ strong: <strong className="font-semibold text-foreground" /> }}
        />
      );
    }

    return transactions > 0 ? t("keepTransactions", { count: transactions }) : t("deleteDescription");
  }

  return (
    <ConfirmDialog
      open
      title={t("deleteTitle", { name })}
      description={description()}
      confirmLabel={withTransactions ? t("deleteWithTransactions") : common("delete")}
      confirmDisabled={!ready || (withTransactions && typedName.trim() !== name)}
      pending={remove.isPending}
      onConfirm={confirm}
      onOpenChange={(open) => !open && onClose()}
    >
      {impact.isError && (
        <Button variant="outline" onClick={() => impact.refetch()}>
          {t("tryAgain")}
        </Button>
      )}
      {impact.isSuccess && transactions > 0 && (
        <fieldset disabled={remove.isPending} className="grid gap-2 text-sm">
          <legend className="sr-only">{t("deletionOptions")}</legend>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name={optionsId}
              checked={!deleteTransactions}
              onChange={() => {
                setDeleteTransactions(false);
                setTypedName("");
              }}
            />
            {t("deleteOnlyCustomer")}
          </label>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name={optionsId}
              checked={deleteTransactions}
              onChange={() => setDeleteTransactions(true)}
            />
            {t("deleteWithTransactions")}
          </label>
          {withTransactions && (
            <label className="mt-1 grid gap-1.5" htmlFor={nameId}>
              {t("typeCustomerName", { name })}
              <Input
                id={nameId}
                autoComplete="off"
                value={typedName}
                onChange={(event) => setTypedName(event.target.value)}
              />
            </label>
          )}
        </fieldset>
      )}
    </ConfirmDialog>
  );
}
