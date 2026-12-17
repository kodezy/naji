import { useTranslation } from "react-i18next";

import { NewTransactionButton } from "@/components/transactions/new-transaction-button";
import { TransactionsToolbar } from "@/components/transactions/transactions-toolbar";
import { TransactionsView } from "@/components/transactions/transactions-view";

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
