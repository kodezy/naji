import { Link } from "@tanstack/react-router";
import { Receipt, SearchX, TriangleAlert } from "lucide-react";

import { EmptyFrame } from "@/components/layout/empty-frame";
import { NewTransactionButton } from "@/components/transactions/new-transaction-button";
import { Button } from "@/components/ui/button";

export type EmptyKind = "none" | "filtered" | "error";

type TransactionsEmptyProps = {
  kind: EmptyKind;
  hasGames: boolean;
  onClearFilters: () => void;
  onRetry: () => void;
  onNew: () => void;
};

export function TransactionsEmpty({ kind, hasGames, onClearFilters, onRetry, onNew }: TransactionsEmptyProps) {
  if (kind === "error") {
    return (
      <EmptyFrame
        icon={<TriangleAlert />}
        title="Could not load transactions"
        description="Check your connection and try again."
        action={
          <Button variant="outline" onClick={onRetry}>
            Try again
          </Button>
        }
      />
    );
  }

  if (kind === "filtered") {
    return (
      <EmptyFrame
        icon={<SearchX />}
        title="No transactions match these filters"
        description="Try a different period or clear the filters."
        action={
          <Button variant="outline" onClick={onClearFilters}>
            Clear filters
          </Button>
        }
      />
    );
  }

  return (
    <EmptyFrame
      icon={<Receipt />}
      title="No transactions yet"
      description={
        hasGames
          ? "A transaction records a purchase or a sale you already made. Add one to start tracking stock and profit."
          : "Accounts, worlds, and assets belong to a game. Create one before recording a transaction."
      }
      action={
        hasGames ? (
          <NewTransactionButton onClick={onNew} />
        ) : (
          <Button asChild>
            <Link to="/games" search={{ new: 1 }}>
              Create your first game
            </Link>
          </Button>
        )
      }
    />
  );
}
