import { useTranslation } from "react-i18next";

import { FilterSelect } from "@/components/filters/filter-select";
import { Button } from "@/components/ui/button";
import type { useCatalogFilters } from "@/hooks/use-catalog-filters";

export function GameScopeSelect({
  scope,
  changeGame,
  pendingGameChange,
  failedGameChange,
  cancelGameChange,
  retryGameChange,
}: ReturnType<typeof useCatalogFilters>) {
  const { t } = useTranslation("filters");
  const { gameCatalog, gameIds, gameNames, explicit, effectiveGameId } = scope;
  const missingIds = gameIds.filter((id) => !gameNames.has(id));
  const options = [
    ...[...gameNames].map(([id, name]) => ({ id, name })),
    ...missingIds.map((id) => ({ id, name: t("unavailableGame", { id }) })),
  ];
  const noGames = gameCatalog.isSuccess && !gameCatalog.isPlaceholderData && !explicit && options.length === 0;
  const name = effectiveGameId ? gameNames.get(effectiveGameId) : undefined;
  let summary: string | undefined;

  if (explicit) {
    summary = gameIds.length > 1 ? t("selectedGames", { count: gameIds.length }) : undefined;
    if (gameIds.length === 0) {
      summary = t("gameUnavailable");
    }
  } else if (noGames) {
    summary = t("noGames");
  } else if (gameCatalog.isError) {
    summary = t("gamesFailed");
  } else {
    summary = name ?? (gameCatalog.isPending ? t("gamesLoading") : undefined);
  }

  return (
    <FilterSelect
      label={t("game")}
      allLabel={t("allGames")}
      searchPlaceholder={t("searchGame")}
      clearLabel={t("clearGame")}
      emptyText={gameCatalog.isPending ? t("gamesLoading") : undefined}
      values={gameIds}
      options={options}
      summary={summary}
      clearable={explicit}
      disabled={noGames}
      updating={pendingGameChange}
      className="w-auto max-w-full"
      onChange={changeGame}
      footer={
        (gameCatalog.isError || pendingGameChange) && (
          <div className="flex flex-col px-1">
            {gameCatalog.isError && (
              <Button variant="ghost" size="sm" onClick={() => void gameCatalog.refetch()}>
                {t("retryGames")}
              </Button>
            )}
            {pendingGameChange && (
              <>
                <p role="status" className="p-1 text-xs text-muted-foreground">
                  {t(failedGameChange ? "gameChangeFailed" : "gameChangePending")}
                </p>
                {failedGameChange && (
                  <Button variant="ghost" size="sm" onClick={() => void retryGameChange()}>
                    {t("retryGameChange")}
                  </Button>
                )}
                <Button variant="ghost" size="sm" onClick={cancelGameChange}>
                  {t("cancelGameChange")}
                </Button>
              </>
            )}
          </div>
        )
      }
    />
  );
}
