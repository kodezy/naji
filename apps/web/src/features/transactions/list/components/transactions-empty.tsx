import { Link } from "@tanstack/react-router";
import { Receipt, SearchX, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { CreateButton } from "@/components/ui/create-button";
import { EmptyFrame } from "@/components/ui/empty-frame";
import { NewTransactionButton } from "@/features/transactions/components/new-transaction-button";

export type EmptyKind = "none" | "filtered" | "error";

export type EmptyCopy = { title: string; hint: string; filtered?: string; newLabel: string };

type TransactionsEmptyProps = {
  copy?: EmptyCopy;
  kind: EmptyKind;
  hasGames: boolean;
  clearFiltersLabel?: string;
  onClearFilters: () => void;
  onRetry: () => void;
  onNew: () => void;
};

export function TransactionsEmpty({
  copy,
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
        title={copy?.filtered ?? t("noMatches")}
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
      title={copy?.title ?? t("empty")}
      description={hasGames ? (copy?.hint ?? t("emptyHint")) : t("emptyNoGamesHint")}
      action={
        hasGames ? (
          copy ? (
            <CreateButton label={copy.newLabel} onClick={onNew} />
          ) : (
            <NewTransactionButton onClick={onNew} />
          )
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
