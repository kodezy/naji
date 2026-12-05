import type { CustomerMetric, Granularity } from "@naji/schemas";
import { useNavigate } from "@tanstack/react-router";

import { CumulativeProfitChart } from "@/components/dashboard/cumulative-profit-chart";
import { InventoryTable } from "@/components/dashboard/inventory-table";
import { ProfitChart } from "@/components/dashboard/profit-chart";
import { PurchasesSalesChart } from "@/components/dashboard/purchases-sales-chart";
import { StatCard } from "@/components/dashboard/stat-card";
import { TopAssets } from "@/components/dashboard/top-assets";
import { TopCustomers } from "@/components/dashboard/top-customers";
import { DateRangePicker } from "@/components/filters/date-range-picker";
import { FilterBar } from "@/components/filters/filter-bar";
import { PageHeader } from "@/components/layout/page-header";
import { Money } from "@/components/values/money";
import { SignedAmount } from "@/components/values/signed-amount";
import { useDashboard } from "@/hooks/use-dashboard";
import { useFilters } from "@/hooks/use-filters";
import type { DashboardSearch, FilterSearch } from "@/shared/filters/search";

export function DashboardPage() {
  const { search: filterSearch, setPeriod } = useFilters();
  const search = filterSearch as DashboardSearch;
  const navigate = useNavigate();
  const { period, summary, series, topCustomers, topAssets, inventory } = useDashboard(search);
  const current = summary.data?.current;
  const previous = summary.data?.previous;
  const empty = current?.transactions === 0;
  const scope: FilterSearch = { ...search, from: period.from, to: period.to, q: undefined };

  function setView(changes: Partial<Pick<DashboardSearch, "granularity" | "metric">>) {
    navigate({ to: ".", search: (prev) => ({ ...prev, ...changes }), replace: true });
  }

  return (
    <>
      <PageHeader title="Dashboard" />
      <div className="flex flex-col gap-4 p-4 md:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <DateRangePicker from={period.from} to={period.to} onChange={({ from, to }) => setPeriod(from, to)} />
          <FilterBar />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label="Total purchases"
            value={current && <Money value={current.totalPurchases} />}
            current={current?.totalPurchases}
            previous={previous?.totalPurchases}
          />
          <StatCard
            label="Total sales"
            value={current && <Money value={current.totalSales} />}
            current={current?.totalSales}
            previous={previous?.totalSales}
          />
          <StatCard
            toned
            label="Realized profit"
            value={current && <SignedAmount value={current.realizedProfit} />}
            current={current?.realizedProfit}
            previous={previous?.realizedProfit}
          />
          <StatCard
            label="Transactions"
            value={current && <span className="tabular">{current.transactions}</span>}
            current={current && String(current.transactions)}
            previous={previous && String(previous.transactions)}
          />
        </div>
        <PurchasesSalesChart
          series={series.data}
          empty={empty}
          onGranularityChange={(granularity: Granularity) => setView({ granularity })}
        />
        <div className="grid gap-4 lg:grid-cols-2">
          <ProfitChart series={series.data} empty={empty} />
          <CumulativeProfitChart series={series.data} empty={empty} />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <TopCustomers
            customers={topCustomers.data}
            metric={search.metric ?? "profit"}
            scope={scope}
            onMetricChange={(metric: CustomerMetric) => setView({ metric })}
          />
          <TopAssets assets={topAssets.data} scope={scope} />
        </div>
        <InventoryTable items={inventory.data} />
      </div>
    </>
  );
}
