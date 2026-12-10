import { Link } from "@tanstack/react-router";
import { Gem, Globe, type LucideIcon, Plus, Tags, UserRound } from "lucide-react";
import { useState } from "react";

import { CategoriesList } from "@/components/categories/categories-list";
import { AccountsTab } from "@/components/games/accounts-tab";
import { AssetsTab } from "@/components/games/assets-tab";
import { GameTitle } from "@/components/games/game-title";
import { WorldsTab } from "@/components/games/worlds-tab";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useGames } from "@/hooks/use-catalog";

export type GameTab = "accounts" | "worlds" | "categories" | "assets";

type GamePageProps = {
  gameId: string;
  tab: GameTab;
  onTabChange: (tab: GameTab) => void;
};

const TABS: { value: GameTab; label: string; icon: LucideIcon }[] = [
  { value: "accounts", label: "Accounts", icon: UserRound },
  { value: "worlds", label: "Worlds", icon: Globe },
  { value: "categories", label: "Categories", icon: Tags },
  { value: "assets", label: "Assets", icon: Gem },
];

const NOUNS: Record<GameTab, string> = {
  accounts: "account",
  worlds: "world",
  categories: "category",
  assets: "asset",
};

export function GamePage({ gameId, tab, onTabChange }: GamePageProps) {
  const [creating, setCreating] = useState(false);
  const games = useGames();
  const game = games.data?.find((candidate) => candidate.id === gameId);

  return (
    <>
      <PageHeader title={game ? <GameTitle game={game} /> : "Game"} parent={{ label: "Games", to: "/games" }} />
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
          <Tabs value={tab} onValueChange={(next) => onTabChange(next as GameTab)}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <TabsList>
                {TABS.map(({ value, label, icon: Icon }) => (
                  <TabsTrigger key={value} value={value}>
                    <Icon aria-hidden />
                    {label}
                  </TabsTrigger>
                ))}
              </TabsList>
              <Button onClick={() => setCreating(true)}>
                <Plus />
                New {NOUNS[tab]}
              </Button>
            </div>
            <TabsContent value="accounts" className="pt-2">
              <AccountsTab gameId={game.id} creating={creating && tab === "accounts"} onCreatingChange={setCreating} />
            </TabsContent>
            <TabsContent value="worlds" className="pt-2">
              <WorldsTab gameId={game.id} creating={creating && tab === "worlds"} onCreatingChange={setCreating} />
            </TabsContent>
            <TabsContent value="categories" className="pt-2">
              <CategoriesList
                gameId={game.id}
                creating={creating && tab === "categories"}
                onCreatingChange={setCreating}
              />
            </TabsContent>
            <TabsContent value="assets" className="pt-2">
              <AssetsTab gameId={game.id} creating={creating && tab === "assets"} onCreatingChange={setCreating} />
            </TabsContent>
          </Tabs>
        )}
      </div>
    </>
  );
}
