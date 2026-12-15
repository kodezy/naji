import { Link } from "@tanstack/react-router";
import { Gem, Globe, type LucideIcon, Plus, Tags, UserRound } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { CategoriesList } from "@/components/categories/categories-list";
import { AccountsTab } from "@/components/games/accounts-tab";
import { AssetsTab } from "@/components/games/assets-tab";
import { GameTitle } from "@/components/games/game-title";
import { ServersTab } from "@/components/games/servers-tab";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useGames } from "@/hooks/use-catalog";

type GameTab = "accounts" | "servers" | "categories" | "assets";

type GamePageProps = {
  gameId: string;
  tab: GameTab;
  onTabChange: (tab: GameTab) => void;
};

const TABS: { value: GameTab; icon: LucideIcon }[] = [
  { value: "accounts", icon: UserRound },
  { value: "servers", icon: Globe },
  { value: "categories", icon: Tags },
  { value: "assets", icon: Gem },
];

const NOUNS: Record<GameTab, "account" | "server" | "category" | "asset"> = {
  accounts: "account",
  servers: "server",
  categories: "category",
  assets: "asset",
};

export function GamePage({ gameId, tab, onTabChange }: GamePageProps) {
  const { t } = useTranslation("catalog");
  const { t: layout } = useTranslation("layout");
  const [creating, setCreating] = useState(false);
  const games = useGames();
  const game = games.data?.find((candidate) => candidate.id === gameId);

  return (
    <>
      <PageHeader
        title={game ? <GameTitle game={game} /> : t("game")}
        parent={{ label: layout("nav.games"), to: "/games" }}
      />
      <div className="flex flex-col gap-4 p-4 md:p-6">
        {games.isPending && <Skeleton className="h-16 w-full" />}
        {games.data && !game && (
          <p className="text-sm text-muted-foreground">
            {t("gameNotFound")}{" "}
            <Link to="/games" className="text-foreground underline underline-offset-4">
              {t("backToGames")}
            </Link>
          </p>
        )}
        {game && (
          <Tabs value={tab} onValueChange={(next) => onTabChange(next as GameTab)}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="max-w-full overflow-x-auto">
                <TabsList>
                  {TABS.map(({ value, icon: Icon }) => (
                    <TabsTrigger key={value} value={value}>
                      <Icon aria-hidden />
                      {t(value)}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </div>
              <Button onClick={() => setCreating(true)}>
                <Plus />
                {t(`kinds.${NOUNS[tab]}.new`)}
              </Button>
            </div>
            <TabsContent value="accounts" className="pt-2">
              <AccountsTab gameId={game.id} creating={creating && tab === "accounts"} onCreatingChange={setCreating} />
            </TabsContent>
            <TabsContent value="servers" className="pt-2">
              <ServersTab gameId={game.id} creating={creating && tab === "servers"} onCreatingChange={setCreating} />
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
