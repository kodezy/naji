import type { Game, ReferenceGame } from "@naji/schemas";
import { Link2, Unlink2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { LinkGameDialog } from "@/components/games/link-game-dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useUnlinkGame } from "@/hooks/use-game-reference";
import { useReferenceGames } from "@/hooks/use-reference";
import { describeApiError } from "@/shared/api/describe-error";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";
import { useLocale } from "@/shared/i18n/store";
import { referenceName } from "@/shared/reference/reference-name";

export function GameReference({ game }: { game: Game }) {
  const { t } = useTranslation("catalog");
  const knownGames = useReferenceGames().data ?? [];
  const [linking, setLinking] = useState(false);

  if (game.referenceId) {
    return <LinkedGame game={game} known={knownGames.find(({ id }) => id === game.referenceId)} />;
  }

  if (knownGames.length === 0) {
    return null;
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="-ml-2.5 self-start text-muted-foreground"
        onClick={() => setLinking(true)}
      >
        <Link2 />
        {t("linkGame")}
      </Button>
      <LinkGameDialog game={game} knownGames={knownGames} open={linking} onOpenChange={setLinking} />
    </>
  );
}

function LinkedGame({ game, known }: { game: Game; known: ReferenceGame | undefined }) {
  const { t } = useTranslation("catalog");
  const locale = useLocale();
  const unlink = useUnlinkGame(game.id);
  const [confirming, setConfirming] = useState(false);

  async function confirm() {
    try {
      await unlink.mutateAsync();
      notifySuccess(t("gameUnlinked"));
    } catch (failure) {
      notifyError(t("gameNotUnlinked", { reason: describeApiError(failure) }));
    }

    setConfirming(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 text-muted-foreground">
      {known && <p>{t("linkedTo", { name: referenceName(known.names, locale) })}</p>}
      <Button type="button" variant="ghost" size="sm" className="-ml-2.5" onClick={() => setConfirming(true)}>
        <Unlink2 />
        {t("unlinkGame")}
      </Button>
      <ConfirmDialog
        open={confirming}
        title={t("unlinkGameTitle", { name: game.name })}
        description={t("unlinkGameDescription")}
        confirmLabel={t("unlinkGame")}
        pending={unlink.isPending}
        onConfirm={confirm}
        onOpenChange={setConfirming}
      />
    </div>
  );
}
