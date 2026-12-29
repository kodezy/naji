import { useTranslation } from "react-i18next";

import { NewTransactionButton } from "@/features/transactions/components/new-transaction-button";
import { TransactionsToolbar } from "@/features/transactions/list/components/transactions-toolbar";
import { TransactionsView } from "@/features/transactions/list/components/transactions-view";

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
