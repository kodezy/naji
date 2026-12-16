import { useTranslation } from "react-i18next";

import { CreateButton } from "@/components/ui/create-button";

type NewTransactionButtonProps = { onClick: () => void; compact?: boolean };

export function NewTransactionButton({ onClick, compact }: NewTransactionButtonProps) {
  const { t } = useTranslation("transactions");

  return <CreateButton label={t("new")} compact={compact} onClick={onClick} />;
}
