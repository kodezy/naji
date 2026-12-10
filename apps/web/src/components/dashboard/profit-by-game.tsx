import type { ProfitByGame } from "@naji/schemas";

import { ChartCard } from "@/components/charts/chart-card";
import { RankedBarList } from "@/components/charts/ranked-bar-list";
import { SignedAmount } from "@/components/values/signed-amount";
import type { FilterSearch } from "@/shared/filters/search";

type ProfitByGameCardProps = {
  games: ProfitByGame[] | undefined;
  empty: boolean;
  scope: FilterSearch;
};

export function ProfitByGameCard({ games, empty, scope }: ProfitByGameCardProps) {
  return (
    <ChartCard title="Profit by game" state={!games ? "loading" : empty || games.length === 0 ? "empty" : "ready"}>
      <RankedBarList
        items={(games ?? []).map((row) => ({
          id: row.gameId,
          label: row.name,
          value: Number(row.profit),
          display: <SignedAmount value={row.profit} />,
          search: { ...scope, gameId: row.gameId },
        }))}
      />
    </ChartCard>
  );
}
