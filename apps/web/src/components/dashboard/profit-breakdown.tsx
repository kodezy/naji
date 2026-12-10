import { useTranslation } from "react-i18next";

import { ChartCard } from "@/components/charts/chart-card";
import { RankedBarList } from "@/components/charts/ranked-bar-list";
import { SignedAmount } from "@/components/values/signed-amount";
import type { FilterSearch } from "@/shared/filters/search";

type Row = { id: string; name: string; profit: string };
type FilterKey = "gameId" | "categoryId";

type ProfitBreakdownCardProps = {
  title: string;
  rows: Row[] | undefined;
  empty: boolean;
  scope: FilterSearch;
  filterKey: FilterKey;
};

export function ProfitBreakdownCard({ title, rows, empty, scope, filterKey }: ProfitBreakdownCardProps) {
  const { t } = useTranslation("dashboard");

  return (
    <ChartCard
      title={title}
      emptyText={t("noActivity")}
      state={!rows ? "loading" : empty || rows.length === 0 ? "empty" : "ready"}
    >
      <RankedBarList
        items={(rows ?? []).map((row) => ({
          id: row.id,
          label: row.name,
          value: Number(row.profit),
          display: <SignedAmount value={row.profit} />,
          search: { ...scope, [filterKey]: row.id },
        }))}
      />
    </ChartCard>
  );
}
