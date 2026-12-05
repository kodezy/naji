import { Link } from "@tanstack/react-router";

import { AccountsTab } from "@/components/games/accounts-tab";
import { AssetsTab } from "@/components/games/assets-tab";
import { GameHeader } from "@/components/games/game-header";
import { WorldsTab } from "@/components/games/worlds-tab";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useGames } from "@/hooks/use-catalog";

export type GameTab = "accounts" | "worlds" | "assets";

type GamePageProps = {
  gameId: string;
  tab: GameTab;
  onTabChange: (tab: GameTab) => void;
};

export function GamePage({ gameId, tab, onTabChange }: GamePageProps) {
  const games = useGames();
  const game = games.data?.find((candidate) => candidate.id === gameId);

  return (
    <>
      <PageHeader title="Games" />
      <div className="flex flex-col gap-4 p-4 md:p-6">
        {games.isPending && <Skeleton className="h-16 w-full" />}
        {games.data && !game && (
          <p className="text-sm text-muted-foreground">
            Game not found.{" "}
            <Link to="/games" className="text-foreground underline underline-offset-4">
              Back to games
            </Link>
          </p>
        )}
        {game && (
          <>
            <GameHeader game={game} />
            <Tabs value={tab} onValueChange={(next) => onTabChange(next as GameTab)}>
              <TabsList>
                <TabsTrigger value="accounts">Accounts</TabsTrigger>
                <TabsTrigger value="worlds">Worlds</TabsTrigger>
                <TabsTrigger value="assets">Assets</TabsTrigger>
              </TabsList>
              <TabsContent value="accounts" className="pt-2">
                <AccountsTab gameId={game.id} />
              </TabsContent>
              <TabsContent value="worlds" className="pt-2">
                <WorldsTab gameId={game.id} />
              </TabsContent>
              <TabsContent value="assets" className="pt-2">
                <AssetsTab gameId={game.id} />
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>
    </>
  );
}
