import { Link } from "@tanstack/react-router";
import { Receipt, SearchX, TriangleAlert } from "lucide-react";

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
      <Frame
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
      <Frame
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
    <Frame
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
            <Link to="/games">Create your first game</Link>
          </Button>
        )
      }
    />
  );
}

type FrameProps = { icon: React.ReactNode; title: string; description: string; action: React.ReactNode };

function Frame({ icon, title, description, action }: FrameProps) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-4 py-8 text-center whitespace-normal">
      <div className="flex size-12 items-center justify-center rounded-xl border bg-muted/40 text-muted-foreground [&_svg]:size-5">
        {icon}
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">{title}</p>
        <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}
