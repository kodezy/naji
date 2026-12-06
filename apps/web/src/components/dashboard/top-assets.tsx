import type { TopAsset } from "@naji/schemas";

import { ChartCard } from "@/components/charts/chart-card";
import { RankedBarList } from "@/components/charts/ranked-bar-list";
import { SignedAmount } from "@/components/values/signed-amount";
import type { FilterSearch } from "@/shared/filters/search";

type TopAssetsProps = { assets: TopAsset[] | undefined; scope: FilterSearch };

export function TopAssets({ assets, scope }: TopAssetsProps) {
  return (
    <ChartCard
      title="Assets profit"
      emptyText="No sales in this period"
      state={!assets ? "loading" : assets.length === 0 ? "empty" : "ready"}
    >
      <RankedBarList
        items={(assets ?? []).map((row) => ({
          id: row.assetId,
          label: row.name,
          value: Number(row.profit),
          search: { ...scope, assetId: row.assetId },
        }))}
        format={(item) => <SignedAmount value={assets?.find((row) => row.assetId === item.id)?.profit ?? "0"} />}
      />
    </ChartCard>
  );
}
