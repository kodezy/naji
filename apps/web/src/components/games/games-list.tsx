import { Link } from "@tanstack/react-router";
import { Swords, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";

import { EmptyFrame } from "@/components/layout/empty-frame";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccounts, useAssets, useGames, useServers } from "@/hooks/use-catalog";
import { useFormat } from "@/shared/i18n/use-format";

export function GamesList({ onNew }: { onNew: () => void }) {
  const { t } = useTranslation("catalog");
  const games = useGames();
  const accounts = useAccounts().data ?? [];
  const servers = useServers().data ?? [];
  const assets = useAssets().data ?? [];

  if (games.isPending) {
    return (
      <div className="flex flex-col gap-2">
        {["a", "b", "c"].map((id) => (
          <Skeleton key={id} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  if (games.isError) {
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
        const assetCount = assets.filter((asset) => asset.gameId === game.id).length;

        return (
          <li key={game.id}>
            <Link
              to="/games/$gameId"
              params={{ gameId: game.id }}
              className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none"
            >
              <span className="min-w-0 flex-1 truncate font-medium">{game.name}</span>
              <span className="tabular text-sm text-muted-foreground">
                <Count value={accountCount} countKey="accountCount" /> ·{" "}
                <Count value={serverCount} countKey="serverCount" /> ·{" "}
                <Count value={assetCount} countKey="assetCount" />
              </span>
            </Link>
          </li>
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
