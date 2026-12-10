import type { Granularity, RankingMetric } from "@naji/schemas";
import { useNavigate } from "@tanstack/react-router";
import { Banknote, Percent as PercentIcon, Receipt, ShoppingCart, Tag, TrendingUp } from "lucide-react";
import { useCallback, useState } from "react";

import { CumulativeProfitChart } from "@/components/dashboard/cumulative-profit-chart";
import { ProfitByGameCard } from "@/components/dashboard/profit-by-game";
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
import { NewTransactionButton } from "@/components/transactions/new-transaction-button";
import { TransactionDialog } from "@/components/transactions/transaction-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Money } from "@/components/values/money";
import { Percent } from "@/components/values/percent";
import { SignedAmount } from "@/components/values/signed-amount";
import { useDashboard } from "@/hooks/use-dashboard";
import { useFilters } from "@/hooks/use-filters";
import type { DashboardSearch, FilterSearch } from "@/shared/filters/search";

export function DashboardPage() {
  const { search: filterSearch, setPeriod } = useFilters();
  const search = filterSearch as DashboardSearch;
  const navigate = useNavigate();
  const [customerMetric, setRankingMetric] = useState<RankingMetric>("profit");
  const [assetMetric, setAssetMetric] = useState<RankingMetric>("profit");
  const [creating, setCreating] = useState(false);
  const { period, summary, series, topCustomers, topAssets, profitByGame } = useDashboard(
    search,
    customerMetric,
    assetMetric,
  );
  const current = summary.data;
  const empty = current?.transactions === 0;
  const scope: FilterSearch = { ...search, from: period.from, to: period.to, q: undefined };

  const setGranularity = useCallback(
    (granularity: Granularity) => {
      navigate({ to: ".", search: (prev) => ({ ...prev, granularity }), replace: true, resetScroll: false });
    },
    [navigate],
  );

  return (
    <>
      <PageHeader
        title="Dashboard"
        action={
          <div className="flex items-center gap-2">
            <FilterSheet />
            <NewTransactionButton compact onClick={() => setCreating(true)} />
          </div>
        }
      />
      <div className="flex flex-col gap-4 p-4 md:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <Select value={search.granularity ?? "day"} onValueChange={(next) => setGranularity(next as Granularity)}>
            <SelectTrigger aria-label="Granularity" className="w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" align="start">
              <SelectItem value="day">Day</SelectItem>
              <SelectItem value="week">Week</SelectItem>
              <SelectItem value="month">Month</SelectItem>
            </SelectContent>
          </Select>
          <DateRangePicker from={period.from} to={period.to} onChange={({ from, to }) => setPeriod(from, to)} />
          <FilterBar />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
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
            <StatCard label="Margin" icon={PercentIcon} value={current && <Percent value={current.margin} />} />
          </Reveal>
          <Reveal delay={0.2}>
            <StatCard label="Net cash" icon={Banknote} value={current && <SignedAmount value={current.netCash} />} />
          </Reveal>
          <Reveal delay={0.24}>
            <StatCard
              label="Transactions"
              icon={Receipt}
              value={current && <span className="tabular">{current.transactions}</span>}
            />
          </Reveal>
        </div>
        <Reveal delay={0.28}>
          <PurchasesSalesChart series={series.data} empty={empty} />
        </Reveal>
        <div className="grid gap-4 lg:grid-cols-2">
          <ProfitChart series={series.data} empty={empty} />
          <CumulativeProfitChart series={series.data} empty={empty} />
        </div>
        <ProfitByGameCard games={profitByGame.data} empty={empty} scope={scope} />
        <div className="grid gap-4 lg:grid-cols-2">
          <TopCustomers
            customers={topCustomers.data}
            metric={customerMetric}
            scope={scope}
            onMetricChange={setRankingMetric}
          />
          <TopAssets assets={topAssets.data} metric={assetMetric} scope={scope} onMetricChange={setAssetMetric} />
        </div>
      </div>
      <TransactionDialog mode="create" open={creating} onOpenChange={setCreating} />
    </>
  );
}
