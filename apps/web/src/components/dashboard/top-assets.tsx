import type { CustomerMetric, TopAsset } from "@naji/schemas";

import { ChartCard } from "@/components/charts/chart-card";
import { RankedBarList } from "@/components/charts/ranked-bar-list";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Money } from "@/components/values/money";
import { SignedAmount } from "@/components/values/signed-amount";
import type { FilterSearch } from "@/shared/filters/search";

type TopAssetsProps = {
  assets: TopAsset[] | undefined;
  metric: CustomerMetric;
  scope: FilterSearch;
  onMetricChange: (metric: CustomerMetric) => void;
};

export function TopAssets({ assets, metric, scope, onMetricChange }: TopAssetsProps) {
  const render = (value: string) => (metric === "profit" ? <SignedAmount value={value} /> : <Money value={value} />);

  return (
    <ChartCard
      title="Top assets"
      emptyText="No sales in this period"
      actions={
        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          aria-label="Ranking metric"
          value={metric}
          onValueChange={(next) => next && onMetricChange(next as CustomerMetric)}
        >
          <ToggleGroupItem value="profit">Profit</ToggleGroupItem>
          <ToggleGroupItem value="volume">Volume</ToggleGroupItem>
        </ToggleGroup>
      }
      state={!assets ? "loading" : assets.length === 0 ? "empty" : "ready"}
    >
      <RankedBarList
        items={(assets ?? []).map((row) => ({
          id: row.assetId,
          label: row.name,
          value: Number(row.value),
          search: { ...scope, assetId: row.assetId },
        }))}
        format={(item) => render(assets?.find((row) => row.assetId === item.id)?.value ?? "0")}
      />
    </ChartCard>
  );
}
