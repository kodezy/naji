import { Link } from "@tanstack/react-router";
import { Receipt, SearchX, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";

import { EmptyFrame } from "@/components/layout/empty-frame";
import { NewTransactionButton } from "@/components/transactions/new-transaction-button";
import { Button } from "@/components/ui/button";

export type EmptyKind = "none" | "filtered" | "error";

type TransactionsEmptyProps = {
  kind: EmptyKind;
  hasGames: boolean;
  clearFiltersLabel?: string;
  onClearFilters: () => void;
  onRetry: () => void;
  onNew: () => void;
};

export function TransactionsEmpty({
  kind,
  hasGames,
  clearFiltersLabel,
  onClearFilters,
  onRetry,
  onNew,
}: TransactionsEmptyProps) {
  const { t } = useTranslation("transactions");
  const { t: filters } = useTranslation("filters");

  if (kind === "error") {
    return (
      <EmptyFrame
        icon={<TriangleAlert />}
        title={t("loadFailed")}
        description={t("loadFailedHint")}
        action={
          <Button variant="outline" onClick={onRetry}>
            {t("tryAgain")}
          </Button>
        }
      />
    );
  }

  if (kind === "filtered") {
    return (
      <EmptyFrame
        icon={<SearchX />}
        title={t("noMatches")}
        description={t("noMatchesHint")}
        action={
          <Button variant="outline" onClick={onClearFilters}>
            {clearFiltersLabel ?? filters("clearFilters")}
          </Button>
        }
      />
    );
  }

  return (
    <EmptyFrame
      icon={<Receipt />}
      title={t("empty")}
      description={hasGames ? t("emptyHint") : t("emptyNoGamesHint")}
      action={
        hasGames ? (
          <NewTransactionButton onClick={onNew} />
        ) : (
          <Button asChild>
            <Link to="/games" search={{ new: 1 }}>
              {t("createFirstGame")}
            </Link>
          </Button>
        )
      }
    />
  );
}
