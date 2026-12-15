import type { Granularity, RankingMetric } from "@naji/schemas";
import { useNavigate } from "@tanstack/react-router";
import { Receipt, ShoppingCart, Tag, TrendingUp } from "lucide-react";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";

import { CumulativeProfitChart } from "@/components/dashboard/cumulative-profit-chart";
import { PercentChart } from "@/components/dashboard/percent-chart";
import { ProfitBreakdownCard } from "@/components/dashboard/profit-breakdown";
import { ProfitChart } from "@/components/dashboard/profit-chart";
import { PurchasesSalesChart } from "@/components/dashboard/purchases-sales-chart";
import { StatCard } from "@/components/dashboard/stat-card";
import { TopAssets } from "@/components/dashboard/top-assets";
import { TopCustomers } from "@/components/dashboard/top-customers";
import { Reveal } from "@/components/effects/reveal";
import { DateRangePicker } from "@/components/filters/date-range-picker";
import { FilterBar } from "@/components/filters/filter-bar";
import { PageHeader } from "@/components/layout/page-header";
import { NewTransactionButton } from "@/components/transactions/new-transaction-button";
import { TransactionDialog } from "@/components/transactions/transaction-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Money } from "@/components/values/money";
import { SignedAmount } from "@/components/values/signed-amount";
import { useCatalogFilters } from "@/hooks/use-catalog-filters";
import { useDashboard } from "@/hooks/use-dashboard";
import { useFilters } from "@/hooks/use-filters";
import { type DashboardSearch, FILTER_KEYS, type FilterSearch } from "@/shared/filters/search";

export function DashboardPage() {
  const { t } = useTranslation("dashboard");
  const { t: layout } = useTranslation("layout");
  const { search: filterSearch, setPeriod } = useFilters();
  const search = filterSearch as DashboardSearch;
  const {
    scope: { effectiveGameId, showGameContext },
    reconcileGame,
  } = useCatalogFilters();
  const navigate = useNavigate();
  const [customerMetric, setRankingMetric] = useState<RankingMetric>("profit");
  const [assetMetric, setAssetMetric] = useState<RankingMetric>("profit");
  const [creating, setCreating] = useState(false);
  const { period, summary, series, topCustomers, topAssets, profitByGame, profitByCategory } = useDashboard(
    search,
    customerMetric,
    assetMetric,
  );
  const current = summary.data;
  const empty = !summary.isPlaceholderData && current?.transactions === 0;
  const scope: FilterSearch = {
    ...Object.fromEntries(FILTER_KEYS.map((key) => [key, search[key]])),
    from: period.from,
    to: period.to,
  };

  const setGranularity = useCallback(
    (granularity: Granularity) => {
      navigate({ to: ".", search: (prev) => ({ ...prev, granularity }), replace: true, resetScroll: false });
    },
    [navigate],
  );

  return (
    <>
      <PageHeader
        title={layout("nav.dashboard")}
        action={<NewTransactionButton compact onClick={() => setCreating(true)} />}
      />
      <div className="flex flex-col gap-4 p-4 md:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <FilterBar recoverEmpty={empty}>
            <Select value={search.granularity ?? "day"} onValueChange={(next) => setGranularity(next as Granularity)}>
              <SelectTrigger aria-label={t("granularity")} className="w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" align="start">
                <SelectItem value="day">{t("day")}</SelectItem>
                <SelectItem value="week">{t("week")}</SelectItem>
                <SelectItem value="month">{t("month")}</SelectItem>
              </SelectContent>
            </Select>
            <DateRangePicker from={period.from} to={period.to} onChange={({ from, to }) => setPeriod(from, to)} />
          </FilterBar>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Reveal delay={0.04}>
            <StatCard
              label={t("purchases")}
              icon={ShoppingCart}
              value={current && <Money value={current.totalPurchases} />}
            />
          </Reveal>
          <Reveal delay={0.08}>
            <StatCard label={t("sales")} icon={Tag} value={current && <Money value={current.totalSales} />} />
          </Reveal>
          <Reveal delay={0.12}>
            <StatCard
              label={t("profit")}
              icon={TrendingUp}
              value={current && <SignedAmount value={current.realizedProfit} />}
            />
          </Reveal>
          <Reveal delay={0.16}>
            <StatCard
              label={t("transactions")}
              icon={Receipt}
              value={current && <span className="tabular">{current.transactions}</span>}
            />
          </Reveal>
        </div>
        <Reveal delay={0.2}>
          <PurchasesSalesChart series={series.data} empty={empty} />
        </Reveal>
        <div className="grid gap-4 lg:grid-cols-2">
          <ProfitChart series={series.data} empty={empty} />
          <CumulativeProfitChart series={series.data} empty={empty} />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <PercentChart title={t("margin")} dataKey="margin" series={series.data} empty={empty} />
          <PercentChart title={t("roi")} dataKey="roi" series={series.data} empty={empty} />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <ProfitBreakdownCard
            title={t("profitByGame")}
            rows={profitByGame.data?.map(({ gameId, name, profit }) => ({ id: gameId, name, profit }))}
            empty={empty}
            searchFor={(id) => reconcileGame(scope, id)}
          />
          <ProfitBreakdownCard
            title={t("profitByCategory")}
            rows={profitByCategory.data?.map(({ categoryIds, name, profit }) => ({
              id: categoryIds.join(","),
              name,
              profit,
            }))}
            empty={empty}
            searchFor={(id) => ({ ...scope, categoryId: id })}
          />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <TopCustomers
            customers={topCustomers.data}
            metric={customerMetric}
            scope={scope}
            onMetricChange={setRankingMetric}
          />
          <TopAssets
            assets={topAssets.data}
            metric={assetMetric}
            scope={scope}
            showGameContext={showGameContext}
            onMetricChange={setAssetMetric}
          />
        </div>
      </div>
      <TransactionDialog mode="create" open={creating} onOpenChange={setCreating} contextGameId={effectiveGameId} />
    </>
  );
}
