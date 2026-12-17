import { Link } from "@tanstack/react-router";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { CategoriesList } from "@/components/categories/categories-list";
import { AccountsTab } from "@/components/games/accounts-tab";
import { AssetsTab } from "@/components/games/assets-tab";
import { GameTitle } from "@/components/games/game-title";
import { ServersTab } from "@/components/games/servers-tab";
import { PageHeader } from "@/components/layout/page-header";
import { CreateButton } from "@/components/ui/create-button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useGames, usePrefetchGameCatalog } from "@/hooks/use-catalog";

type GameTab = "accounts" | "servers" | "categories" | "assets";

type GamePageProps = {
  gameId: string;
  tab: GameTab;
  onTabChange: (tab: GameTab) => void;
};

const TABS: GameTab[] = ["accounts", "servers", "categories", "assets"];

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
        action={game && <CreateButton label={t(`kinds.${NOUNS[tab]}.new`)} compact onClick={() => setCreating(true)} />}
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
            <GameTabs tab={tab} />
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

function GameTabs({ tab }: { tab: GameTab }) {
  const { t } = useTranslation("catalog");
  usePrefetchGameCatalog();

  const stripRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [canScrollStart, setCanScrollStart] = useState(false);
  const [canScrollEnd, setCanScrollEnd] = useState(false);

  const updateScrollEdges = useCallback((strip: HTMLDivElement) => {
    setCanScrollStart(strip.scrollLeft > 1);
    setCanScrollEnd(strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 1);
  }, []);

  useLayoutEffect(() => {
    const strip = stripRef.current;
    const list = listRef.current;
    if (!strip || !list) return;

    const syncScroll = () => {
      const selected = list.querySelector(`[data-game-tab="${tab}"]`);
      if (selected) revealTab(strip, selected);

      updateScrollEdges(strip);
    };

    syncScroll();
    if (typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(syncScroll);
    observer.observe(strip);
    observer.observe(list);
    return () => observer.disconnect();
  }, [tab, updateScrollEdges]);

  return (
    <div
      data-overflow-start={canScrollStart || undefined}
      data-overflow-end={canScrollEnd || undefined}
      className="relative w-full min-w-0 before:pointer-events-none before:absolute before:inset-y-0 before:left-0 before:z-10 before:w-3 before:bg-linear-to-r before:from-background before:opacity-0 data-[overflow-start]:before:opacity-100 after:pointer-events-none after:absolute after:inset-y-0 after:right-0 after:z-10 after:w-3 after:bg-linear-to-l after:from-background after:opacity-0 data-[overflow-end]:after:opacity-100"
    >
      <div
        ref={stripRef}
        className="overflow-x-auto overscroll-x-contain"
        onScroll={(event) => updateScrollEdges(event.currentTarget)}
      >
        <TabsList ref={listRef} aria-label={t("game")} className="w-max min-w-full">
          {TABS.map((value) => (
            <TabsTrigger
              key={value}
              value={value}
              data-game-tab={value}
              className="shrink-0 whitespace-nowrap"
              onFocus={(event) => {
                if (stripRef.current) revealTab(stripRef.current, event.currentTarget);
              }}
            >
              {t(value)}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
    </div>
  );
}

function revealTab(strip: HTMLDivElement, tab: Element) {
  const stripBounds = strip.getBoundingClientRect();
  const tabBounds = tab.getBoundingClientRect();
  const edgeInset = 12;
  const clippedStart = tabBounds.left - stripBounds.left - edgeInset;
  const clippedEnd = tabBounds.right - stripBounds.right + edgeInset;

  if (clippedStart < 0) strip.scrollLeft += clippedStart;
  else if (clippedEnd > 0) strip.scrollLeft += clippedEnd;
}
