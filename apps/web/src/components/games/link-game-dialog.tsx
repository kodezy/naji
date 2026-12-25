import type { Game, ReferenceGame } from "@naji/schemas";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { KnownGamePicker } from "@/components/games/known-game-picker";
import { FormDialog, FormDialogBody } from "@/components/ui/form-dialog";
import { useLinkGame } from "@/hooks/use-game-reference";
import { describeApiError } from "@/shared/api/describe-error";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";
import { useFormat } from "@/shared/i18n/use-format";

type LinkGameDialogProps = {
  game: Game;
  knownGames: ReferenceGame[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function LinkGameDialog({ game, knownGames, open, onOpenChange }: LinkGameDialogProps) {
  const { t } = useTranslation("catalog");
  const { quantity } = useFormat();
  const link = useLinkGame(game.id);
  const [search, setSearch] = useState("");

  function change(next: boolean) {
    setSearch("");
    onOpenChange(next);
  }

  async function pick(known: ReferenceGame) {
    if (link.isPending) {
      return;
    }

    try {
      const { attached } = await link.mutateAsync(known.id);

      change(false);
      notifySuccess(t("gameLinked", { count: attached, quantity: quantity(attached) }));
    } catch (failure) {
      notifyError(t("gameNotLinked", { reason: describeApiError(failure) }));
    }
  }

  return (
    <FormDialog open={open} title={t("linkGame")} description={t("linkGameDescription")} onOpenChange={change}>
      <FormDialogBody aria-busy={link.isPending}>
        <KnownGamePicker
          games={knownGames}
          search={search}
          label={t("searchGame")}
          onSearchChange={setSearch}
          onPick={pick}
        />
      </FormDialogBody>
    </FormDialog>
  );
}
