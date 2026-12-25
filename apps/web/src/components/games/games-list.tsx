import { Swords, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";

import { GameRow } from "@/components/games/game-row";
import { Button } from "@/components/ui/button";
import { EmptyFrame } from "@/components/ui/empty-frame";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccounts, useAssets, useGames, useServers } from "@/hooks/use-catalog";
import { useReferenceGames } from "@/hooks/use-reference";
import { useFormat } from "@/shared/i18n/use-format";

export function GamesList({ onNew }: { onNew: () => void }) {
  const { t } = useTranslation("catalog");
  const games = useGames();
  const accounts = useAccounts().data ?? [];
  const servers = useServers().data ?? [];
  const assets = useAssets().data ?? [];
  const knownGames = useReferenceGames().data ?? [];

  if (games.isPending) {
    return (
      <div className="flex flex-col gap-2">
        {["a", "b", "c"].map((id) => (
          <Skeleton key={id} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  if (!games.data) {
    return (
      <EmptyFrame
        dashed
        icon={<TriangleAlert />}
        title={t("loadGamesFailed")}
        description={t("loadFailedHint")}
        action={
          <Button variant="outline" onClick={() => games.refetch()}>
            {t("tryAgain")}
          </Button>
        }
      />
    );
  }

  if (games.data.length === 0) {
    return (
      <EmptyFrame
        dashed
        icon={<Swords />}
        title={t("noGames")}
        description={t("noGamesHint")}
        action={<Button onClick={onNew}>{t("createFirstGame")}</Button>}
      />
    );
  }

  return (
    <ul className="divide-y rounded-lg border">
      {games.data.map((game) => {
        const accountCount = accounts.filter((item) => item.gameId === game.id).length;
        const serverCount = servers.filter((server) => server.gameId === game.id).length;
        const known = knownGames.find(({ id }) => id === game.referenceId);
        const ownAssets = assets.filter((asset) => asset.gameId === game.id);
        const assetCount = known
          ? known.itemCount + ownAssets.filter(({ referenceId }) => !referenceId).length
          : ownAssets.length;

        return (
          <GameRow
            key={game.id}
            game={game}
            summary={
              <>
                <Count value={accountCount} countKey="accountCount" /> ·{" "}
                <Count value={serverCount} countKey="serverCount" /> ·{" "}
                <Count value={assetCount} countKey="assetCount" />
              </>
            }
          />
        );
      })}
    </ul>
  );
}

function Count({ value, countKey }: { value: number; countKey: "accountCount" | "serverCount" | "assetCount" }) {
  const { t } = useTranslation("catalog");
  const { quantity } = useFormat();

  return t(countKey, { count: value, quantity: quantity(value) });
}
