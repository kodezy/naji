import type { CustomerMetric, Granularity } from "@naji/schemas";
import { useNavigate } from "@tanstack/react-router";
import { Receipt, ShoppingCart, Tag, TrendingUp } from "lucide-react";
import { useState } from "react";

import { CumulativeProfitChart } from "@/components/dashboard/cumulative-profit-chart";
import { InventoryTable } from "@/components/dashboard/inventory-table";
import { ProfitChart } from "@/components/dashboard/profit-chart";
import { PurchasesSalesChart } from "@/components/dashboard/purchases-sales-chart";
import { StatCard } from "@/components/dashboard/stat-card";
import { TopAssets } from "@/components/dashboard/top-assets";
import { TopCustomers } from "@/components/dashboard/top-customers";
import { Reveal } from "@/components/effects/reveal";
import { DateRangePicker } from "@/components/filters/date-range-picker";
import { FilterBar } from "@/components/filters/filter-bar";
import { FilterSheet } from "@/components/filters/filter-sheet";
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
  const [customerMetric, setCustomerMetric] = useState<CustomerMetric>("profit");
  const [assetMetric, setAssetMetric] = useState<CustomerMetric>("profit");
  const { period, summary, series, topCustomers, topAssets, inventory } = useDashboard(
    search,
    customerMetric,
    assetMetric,
  );
  const current = summary.data;
  const empty = current?.transactions === 0;
  const scope: FilterSearch = { ...search, from: period.from, to: period.to, q: undefined };

  function setView(changes: Partial<Pick<DashboardSearch, "granularity">>) {
    navigate({ to: ".", search: (prev) => ({ ...prev, ...changes }), replace: true });
  }

  return (
    <>
      <PageHeader title="Dashboard" action={<FilterSheet />} />
      <div className="flex flex-col gap-4 p-4 md:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <DateRangePicker from={period.from} to={period.to} onChange={({ from, to }) => setPeriod(from, to)} />
          <FilterBar />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Reveal delay={0.04}>
            <StatCard
              label="Purchases"
              icon={ShoppingCart}
              value={current && <Money value={current.totalPurchases} />}
            />
          </Reveal>
          <Reveal delay={0.08}>
            <StatCard label="Sales" icon={Tag} value={current && <Money value={current.totalSales} />} />
          </Reveal>
          <Reveal delay={0.12}>
            <StatCard
              label="Profit"
              icon={TrendingUp}
              value={current && <SignedAmount value={current.realizedProfit} />}
            />
          </Reveal>
          <Reveal delay={0.16}>
            <StatCard
              label="Transactions"
              icon={Receipt}
              value={current && <span className="tabular">{current.transactions}</span>}
            />
          </Reveal>
        </div>
        <Reveal delay={0.2}>
          <PurchasesSalesChart
            series={series.data}
            empty={empty}
            onGranularityChange={(granularity: Granularity) => setView({ granularity })}
          />
        </Reveal>
        <div className="grid gap-4 lg:grid-cols-2">
          <ProfitChart series={series.data} empty={empty} />
          <CumulativeProfitChart series={series.data} empty={empty} />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <TopCustomers
            customers={topCustomers.data}
            metric={customerMetric}
            scope={scope}
            onMetricChange={setCustomerMetric}
          />
          <TopAssets assets={topAssets.data} metric={assetMetric} scope={scope} onMetricChange={setAssetMetric} />
        </div>
        <InventoryTable items={inventory.data} />
      </div>
    </>
  );
}
