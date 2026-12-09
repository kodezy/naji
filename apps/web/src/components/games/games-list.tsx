import { Link } from "@tanstack/react-router";
import { Swords, TriangleAlert } from "lucide-react";

import { EmptyFrame } from "@/components/layout/empty-frame";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Quantity } from "@/components/values/quantity";
import { useAccounts, useAssets, useGames, useWorlds } from "@/hooks/use-catalog";

export function GamesList({ onNew }: { onNew: () => void }) {
  const games = useGames();
  const accounts = useAccounts().data ?? [];
  const worlds = useWorlds().data ?? [];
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
        title="Could not load the games"
        description="Check your connection and try again."
        action={
          <Button variant="outline" onClick={() => games.refetch()}>
            Try again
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
        title="No games yet"
        description="Accounts, worlds, assets, and the currency belong to a game. Create one to start recording transactions."
        action={<Button onClick={onNew}>Create your first game</Button>}
      />
    );
  }

  return (
    <ul className="divide-y rounded-lg border">
      {games.data.map((game) => {
        const accountCount = accounts.filter((item) => item.gameId === game.id).length;
        const worldCount = worlds.filter((item) => item.gameId === game.id).length;
        const assetCount = assets.filter((item) => item.gameId === game.id).length;

        return (
          <li key={game.id}>
            <Link
              to="/games/$gameId"
              params={{ gameId: game.id }}
              className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none"
            >
              <span className="min-w-0 flex-1 truncate font-medium">{game.name}</span>
              <span className="tabular text-sm text-muted-foreground">
                <Count value={accountCount} noun="account" /> · <Count value={worldCount} noun="world" /> ·{" "}
                <Count value={assetCount} noun="asset" />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Count({ value, noun }: { value: number; noun: string }) {
  return (
    <>
      <Quantity value={value} /> {value === 1 ? noun : `${noun}s`}
    </>
  );
}
