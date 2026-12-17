import { granularitySchema, type RankingMetric } from "@naji/schemas";
import { useNavigate } from "@tanstack/react-router";
import { Receipt, ShoppingCart, Tag, TrendingUp } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Reveal } from "@/components/effects/reveal";
import { DateRangePicker } from "@/components/filters/date-range-picker";
import { FilterBar } from "@/components/filters/filter-bar";
import { PageHeader } from "@/components/layout/page-header";
import { CumulativeProfitChart } from "@/components/performance/cumulative-profit-chart";
import { PercentChart } from "@/components/performance/percent-chart";
import { ProfitChart } from "@/components/performance/profit-chart";
import { PurchasesSalesChart } from "@/components/performance/purchases-sales-chart";
import { RankingCard } from "@/components/performance/ranking-card";
import { StatCard } from "@/components/performance/stat-card";
import { TopAssets } from "@/components/performance/top-assets";
import { TopCustomers } from "@/components/performance/top-customers";
import { NewTransactionButton } from "@/components/transactions/new-transaction-button";
import { TransactionDialog } from "@/components/transactions/transaction-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Money } from "@/components/values/money";
import { SignedAmount } from "@/components/values/signed-amount";
import { useCatalogFilters } from "@/hooks/use-catalog-filters";
import { useFilters } from "@/hooks/use-filters";
import { usePerformance } from "@/hooks/use-performance";
import { FILTER_KEYS, type FilterSearch, type PerformanceSearch } from "@/shared/filters/search";

export function PerformancePage() {
  const { t } = useTranslation("performance");
  const { t: layout } = useTranslation("layout");
  const { search: filterSearch, setPeriod } = useFilters();
  const search = filterSearch as PerformanceSearch;
  const {
    scope: { effectiveGameId, showGameContext, showGameContextFor },
    reconcileGame,
  } = useCatalogFilters();
  const navigate = useNavigate();
  const [customerMetric, setCustomerMetric] = useState<RankingMetric>("profit");
  const [communityMetric, setCommunityMetric] = useState<RankingMetric>("profit");
  const [assetMetric, setAssetMetric] = useState<RankingMetric>("profit");
  const [gameMetric, setGameMetric] = useState<RankingMetric>("profit");
  const [categoryMetric, setCategoryMetric] = useState<RankingMetric>("profit");
  const [creating, setCreating] = useState(false);
  const { period, granularity, summary, series, topCustomers, topCommunities, topAssets, topGames, topCategories } =
    usePerformance(search, {
      customers: customerMetric,
      communities: communityMetric,
      assets: assetMetric,
      games: gameMetric,
      categories: categoryMetric,
    });
  const assetGameContext = topAssets.isPlaceholderData ? showGameContextFor(topAssets.data?.gameId) : showGameContext;
  const current = summary.data;
  const empty = !summary.isPlaceholderData && current?.transactions === 0;
  const scope: FilterSearch = {
    ...Object.fromEntries(FILTER_KEYS.map((key) => [key, search[key]])),
    from: period.from,
    to: period.to,
  };

  function setGranularity(value: string) {
    const selected = granularitySchema.parse(value);

    navigate({ to: ".", search: (prev) => ({ ...prev, granularity: selected }), resetScroll: false });
  }

  return (
    <>
      <PageHeader
        title={layout("nav.performance")}
        action={<NewTransactionButton compact onClick={() => setCreating(true)} />}
      />
      <div className="flex flex-col gap-4 p-4 md:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <FilterBar recoverEmpty={empty}>
            <Select value={granularity} onValueChange={setGranularity}>
              <SelectTrigger aria-label={t("granularity")} className="min-w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" align="start">
                {granularitySchema.options.map((option) => (
                  <SelectItem key={option} value={option}>
                    {t(option)}
                  </SelectItem>
                ))}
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
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <RankingCard
            title={t("topGames")}
            emptyText={t("noSales")}
            ranking={topGames}
            toRow={({ gameId, name, value }) => ({
              id: gameId,
              label: name,
              value,
              search: reconcileGame(scope, gameId),
            })}
            metric={gameMetric}
            onMetricChange={setGameMetric}
          />
          <RankingCard
            title={t("topCategories")}
            emptyText={t("noSales")}
            ranking={topCategories}
            toRow={({ categoryIds, name, value }) => ({
              id: name,
              label: name,
              value,
              search: { ...scope, categoryId: categoryIds.join(",") },
            })}
            metric={categoryMetric}
            onMetricChange={setCategoryMetric}
          />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <TopCustomers
            ranking={topCustomers}
            metric={customerMetric}
            scope={scope}
            onMetricChange={setCustomerMetric}
          />
          <RankingCard
            title={t("topCommunities")}
            emptyText={t("noCommunities")}
            ranking={topCommunities}
            toRow={({ communityId, name, value }) => ({
              id: communityId,
              label: name,
              value,
              search: { ...scope, communityId },
            })}
            metric={communityMetric}
            onMetricChange={setCommunityMetric}
          />
          <TopAssets
            ranking={topAssets}
            metric={assetMetric}
            scope={scope}
            showGameContext={assetGameContext}
            onMetricChange={setAssetMetric}
          />
        </div>
      </div>
      <TransactionDialog mode="create" open={creating} onOpenChange={setCreating} contextGameId={effectiveGameId} />
    </>
  );
}
