import { useTranslation } from "react-i18next";

import { TransactionsToolbar } from "@/features/transactions/list/transactions-toolbar";
import { TransactionsView } from "@/features/transactions/list/transactions-view";
import { NewTransactionButton } from "@/features/transactions/new-transaction-button";

export function TransactionsPage() {
  const { t } = useTranslation("layout");

  return (
    <TransactionsView
      title={t("nav.transactions")}
      layout="transactions"
      toolbar={<TransactionsToolbar />}
      action={(open) => <NewTransactionButton compact onClick={open} />}
    />
  );
}
