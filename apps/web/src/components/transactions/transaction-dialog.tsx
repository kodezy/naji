import type { RecordKind, TransactionDto } from "@naji/schemas";
import { useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { TransactionForm } from "@/components/transactions/transaction-form";
import { FormDialog } from "@/components/ui/form-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useGames } from "@/hooks/use-catalog";
import { useSuggestion } from "@/hooks/use-transactions";

type TransactionDialogProps = {
  mode: "create" | "edit";
  transaction?: TransactionDto;
  initialKind?: RecordKind;
  completing?: boolean;
  contextGameId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function TransactionDialog({
  mode,
  transaction,
  initialKind,
  completing,
  contextGameId,
  open,
  onOpenChange,
}: TransactionDialogProps) {
  const { t } = useTranslation("transactions");
  const [dirty, setDirty] = useState(false);
  const opener = useRef<Element | null>(null);

  useLayoutEffect(() => {
    if (open) {
      opener.current = document.activeElement;
    }
  }, [open]);

  function closeNow() {
    setDirty(false);
    onOpenChange(false);
  }

  return (
    <FormDialog
      open={open}
      size="wide"
      dirty={dirty}
      title={mode === "edit" ? t("edit") : t("new")}
      description={mode === "edit" ? t("editDescription") : t("newDescription")}
      hideDescription
      onOpenChange={(next) => (next ? onOpenChange(true) : closeNow())}
      onOpenAutoFocus={(event) => event.preventDefault()}
      onCloseAutoFocus={(event) => {
        event.preventDefault();

        if (opener.current instanceof HTMLElement) {
          opener.current.focus();
        }
      }}
    >
      {open &&
        (mode === "edit" ? (
          <TransactionForm
            key={transaction?.id}
            mode="edit"
            transaction={transaction}
            completing={completing}
            onDirtyChange={setDirty}
            onDone={closeNow}
          />
        ) : (
          <CreateTransactionForm
            contextGameId={contextGameId}
            initialKind={initialKind}
            onDirtyChange={setDirty}
            onDone={closeNow}
          />
        ))}
    </FormDialog>
  );
}

function CreateTransactionForm({
  contextGameId,
  initialKind,
  onDirtyChange,
  onDone,
}: {
  contextGameId?: string;
  initialKind?: RecordKind;
  onDirtyChange: (dirty: boolean) => void;
  onDone: () => void;
}) {
  const games = useGames();
  const context = games.data?.find(({ id }) => id === contextGameId);
  const needsSuggestion = !context && (games.data?.length ?? 0) > 1;
  const suggestion = useSuggestion(needsSuggestion);
  const [initialGameId, setInitialGameId] = useState<string>();

  if (initialGameId === undefined && !games.isPending && (!needsSuggestion || !suggestion.isPending)) {
    const lastUsed = games.data?.find(({ id }) => id === suggestion.data?.gameId);
    const onlyGame = games.data?.length === 1 ? games.data[0] : undefined;

    setInitialGameId(context?.id ?? lastUsed?.id ?? onlyGame?.id ?? "");
  }

  if (initialGameId === undefined) {
    return (
      <div className="flex flex-col gap-4 px-5 py-4">
        {Array.from({ length: 5 }, (_, index) => `field-${index}`).map((id) => (
          <Skeleton key={id} className="h-8 w-full" />
        ))}
      </div>
    );
  }

  return (
    <TransactionForm
      mode="create"
      initialGameId={initialGameId}
      initialKind={initialKind}
      onDirtyChange={onDirtyChange}
      onDone={onDone}
    />
  );
}
