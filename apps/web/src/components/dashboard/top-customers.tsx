import type { CustomerMetric, TopCustomer } from "@naji/schemas";

import { ChartCard } from "@/components/charts/chart-card";
import { RankedBarList } from "@/components/charts/ranked-bar-list";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Money } from "@/components/values/money";
import { SignedAmount } from "@/components/values/signed-amount";
import type { FilterSearch } from "@/shared/filters/search";

type TopCustomersProps = {
  customers: TopCustomer[] | undefined;
  metric: CustomerMetric;
  scope: FilterSearch;
  onMetricChange: (metric: CustomerMetric) => void;
};

export function TopCustomers({ customers, metric, scope, onMetricChange }: TopCustomersProps) {
  const render = (value: string) => (metric === "profit" ? <SignedAmount value={value} /> : <Money value={value} />);

  return (
    <ChartCard
      title="Top customers"
      emptyText="No customers with activity in this period"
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
      table={{
        columns: ["Customer", "Transactions", metric === "profit" ? "Realized profit" : "Volume"],
        rows: (customers ?? []).map((row) => [
          row.name,
          <span key="count" className="tabular">
            {row.transactions}
          </span>,
          <span key="value">{render(row.value)}</span>,
        ]),
      }}
      state={!customers ? "loading" : customers.length === 0 ? "empty" : "ready"}
    >
      <RankedBarList
        items={(customers ?? []).map((row) => ({
          id: row.customerId,
          label: row.name,
          value: Number(row.value),
          search: { ...scope, customerId: row.customerId },
        }))}
        format={(item) => render(customers?.find((row) => row.customerId === item.id)?.value ?? "0")}
      />
    </ChartCard>
  );
}
