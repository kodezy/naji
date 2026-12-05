import { Link } from "@tanstack/react-router";
import { Swords } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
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
      <p role="alert" className="text-sm text-destructive">
        Could not load games. Try again.
      </p>
    );
  }

  if (games.data.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-4 py-12 text-center">
        <Swords className="size-6 text-muted-foreground" />
        <p className="text-sm font-medium">No games yet</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          Accounts, worlds, assets, and the currency belong to a game. Create one to start recording transactions.
        </p>
        <Button onClick={onNew}>Create your first game</Button>
      </div>
    );
  }

  return (
    <ul className="divide-y rounded-lg border">
      {games.data.map((game) => (
        <li key={game.id}>
          <Link
            to="/games/$gameId"
            params={{ gameId: game.id }}
            className="flex items-center gap-4 px-4 py-3 hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none"
          >
            <span className="flex-1 truncate font-medium">{game.name}</span>
            <span className="tabular text-sm text-muted-foreground">
              {accounts.filter((item) => item.gameId === game.id).length} accounts ·{" "}
              {worlds.filter((item) => item.gameId === game.id).length} worlds ·{" "}
              {assets.filter((item) => item.gameId === game.id).length} assets
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
