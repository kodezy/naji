import type { Game } from "@naji/schemas";
import { Link } from "@tanstack/react-router";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";

import { GameNameEditor } from "@/components/games/game-name-editor";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { RowActions } from "@/components/ui/row-actions";
import { useDeleteCatalogItem } from "@/hooks/use-catalog-mutations";
import { describeApiError } from "@/shared/api/describe-error";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";

export function GameRow({ game, summary }: { game: Game; summary: ReactNode }) {
  const { t } = useTranslation("catalog");
  const { t: common } = useTranslation("common");
  const remove = useDeleteCatalogItem("games");
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function confirmDelete() {
    try {
      await remove.mutateAsync(game.id);
      notifySuccess(t("gameDeleted"));
    } catch (failure) {
      notifyError(t("gameNotDeleted", { reason: describeApiError(failure) }));
    }

    setDeleting(false);
  }

  if (editing) {
    return (
      <li className="px-3 py-0.5 md:py-1.5">
        <GameNameEditor game={game} onClose={() => setEditing(false)} />
      </li>
    );
  }

  return (
    <li className="flex items-center pr-3 hover:bg-muted/40 has-[a:focus-visible]:bg-muted/40">
      <Link
        to="/games/$gameId"
        params={{ gameId: game.id }}
        className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 focus-visible:outline-none"
      >
        <span className="min-w-32 flex-1 truncate font-medium">{game.name}</span>
        <span className="tabular text-sm text-muted-foreground">{summary}</span>
      </Link>
      <RowActions name={game.name} onEdit={() => setEditing(true)} onDelete={() => setDeleting(true)} />
      <ConfirmDialog
        open={deleting}
        title={t("deleteGameTitle", { name: game.name })}
        description={t("deleteGameDescription")}
        confirmLabel={common("delete")}
        pending={remove.isPending}
        onConfirm={confirmDelete}
        onOpenChange={setDeleting}
      />
    </li>
  );
}
