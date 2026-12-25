import type { Game, ReferenceSource } from "@naji/schemas";
import { Link } from "@tanstack/react-router";
import { Link2 } from "lucide-react";
import { Fragment, useState } from "react";
import { useTranslation } from "react-i18next";

import { LinkGameDialog } from "@/components/games/link-game-dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useUnlinkGame } from "@/hooks/use-game-reference";
import { useReferenceGames } from "@/hooks/use-reference";
import { describeApiError } from "@/shared/api/describe-error";
import { notifyError, notifySuccess } from "@/shared/feedback/notify";
import { useLocale } from "@/shared/i18n/store";

const TEXT_LINK =
  "rounded-sm underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring";

export function GameReference({ game }: { game: Game }) {
  const { t } = useTranslation("catalog");
  const knownGames = useReferenceGames().data ?? [];
  const [linking, setLinking] = useState(false);

  if (game.referenceId) {
    const sources = knownGames.find(({ id }) => id === game.referenceId)?.sources ?? [];

    return <LinkedGame game={game} sources={sources} />;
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

function LinkedGame({ game, sources }: { game: Game; sources: ReferenceSource[] }) {
  const { t } = useTranslation("catalog");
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
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
      {sources.length > 0 && (
        <>
          <p>
            {t("namesFrom")} <SourceLinks sources={sources} />
          </p>
          <Link to="/credits" className={TEXT_LINK}>
            {t("credits")}
          </Link>
        </>
      )}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="-ml-2.5 text-xs text-muted-foreground"
        onClick={() => setConfirming(true)}
      >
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

function SourceLinks({ sources }: { sources: ReferenceSource[] }) {
  const locale = useLocale();
  const urls = new Map(sources.map(({ name, url }) => [name, url]));
  const parts = new Intl.ListFormat(locale).formatToParts(urls.keys());

  return parts.map(({ type, value }) =>
    type === "element" ? (
      <a key={value} href={urls.get(value)} target="_blank" rel="noopener noreferrer" className={TEXT_LINK}>
        {value}
      </a>
    ) : (
      <Fragment key={`after-${value}`}>{value}</Fragment>
    ),
  );
}
