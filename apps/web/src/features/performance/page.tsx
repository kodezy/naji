import { type AssetRankingMetric, granularitySchema, type RankingMetric, rankingMetricSchema } from "@naji/schemas";
import { useNavigate } from "@tanstack/react-router";
import { ShoppingCart, Tag, TrendingUp, Wallet } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Reveal } from "@/components/effects/reveal";
import { DateRangePicker } from "@/components/filters/date-range-picker";
import { FilterBar } from "@/components/filters/filter-bar";
import { PageHeader } from "@/components/layout/page-header";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatCard } from "@/components/ui/stat-card";
import { Money } from "@/components/values/money";
import { SignedAmount } from "@/components/values/signed-amount";
import { usePerformance } from "@/features/performance/api/use-performance";
import { ProfitChart } from "@/features/performance/components/profit-chart";
import { PurchasesSalesChart } from "@/features/performance/components/purchases-sales-chart";
import { RankingCard } from "@/features/performance/components/ranking-card";
import { StatComparison } from "@/features/performance/components/stat-comparison";
import { type AssetSubject, TopAssets } from "@/features/performance/components/top-assets";
import { type CustomerSubject, TopCustomers } from "@/features/performance/components/top-customers";
import { type ServiceSubject, TopServices } from "@/features/performance/components/top-services";
import { TrendChart } from "@/features/performance/components/trend-chart";
import { NewTransactionButton } from "@/features/transactions/components/new-transaction-button";
import { TransactionDialog } from "@/features/transactions/form/components/transaction-dialog";
import { useCatalogFilters } from "@/hooks/use-catalog-filters";
import { useFilters } from "@/hooks/use-filters";
import {
  BASE_FILTER_KEYS,
  type FilterSearch,
  PERFORMANCE_FILTER_KEYS,
  type PerformanceSearch,
} from "@/shared/filters/search";

const KEYS = [...BASE_FILTER_KEYS, "serviceCategoryId"] as const;

export function PerformancePage() {
  const { t } = useTranslation("performance");
  const { t: layout } = useTranslation("layout");
  const { search: filterSearch, setPeriod } = useFilters();
  const search = filterSearch as PerformanceSearch;
  const {
    scope: { effectiveGameId, showGameContext },
    reconcileGame,
  } = useCatalogFilters();
  const navigate = useNavigate();
  const [customerMetric, setCustomerMetric] = useState<RankingMetric>("profit");
  const [assetMetric, setAssetMetric] = useState<AssetRankingMetric>("profit");
  const [gameMetric, setGameMetric] = useState<RankingMetric>("profit");
  const [customerSubject, setCustomerSubject] = useState<CustomerSubject>("customers");
  const [assetSubject, setAssetSubject] = useState<AssetSubject>("assets");
  const [serviceSubject, setServiceSubject] = useState<ServiceSubject>("services");
  const [creating, setCreating] = useState(false);
  const {
    period,
    granularity,
    summary,
    series,
    topCustomers,
    topCommunities,
    topAssets,
    topGames,
    topCategories,
    topServices,
    topServiceCategories,
  } = usePerformance(search, { customers: customerMetric, assets: assetMetric, games: gameMetric });
  const current = summary.data?.current;
  const empty = !summary.isPlaceholderData && current?.totalPurchases === "0.00" && current.totalSales === "0.00";
  const scope: FilterSearch = {
    ...Object.fromEntries(PERFORMANCE_FILTER_KEYS.map((key) => [key, search[key]])),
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
        <div className="flex flex-wrap items-center gap-1.5 md:gap-2">
          <FilterBar keys={KEYS} recoverEmpty={empty} gameClassName="min-w-20 flex-1 md:min-w-0 md:flex-none">
            <Select value={granularity} onValueChange={setGranularity}>
              <SelectTrigger aria-label={t("granularity")} className="md:min-w-28">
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
            <DateRangePicker
              from={period.from}
              to={period.to}
              className="min-w-0 shrink md:shrink-0"
              onChange={({ from, to }) => setPeriod(from, to)}
            />
          </FilterBar>
        </div>
        <div className="flex flex-wrap gap-3 *:grow *:basis-[calc(50%-0.375rem)] lg:*:basis-0">
          <Reveal delay={0.04}>
            <StatCard
              label={t("purchases")}
              icon={ShoppingCart}
              value={current && <Money value={current.totalPurchases} />}
            >
              <StatComparison indicator="totalPurchases" summary={summary.data} />
            </StatCard>
          </Reveal>
          <Reveal delay={0.08}>
            <StatCard label={t("sales")} icon={Tag} value={current && <Money value={current.totalSales} />}>
              <StatComparison indicator="totalSales" summary={summary.data} />
            </StatCard>
          </Reveal>
          <Reveal delay={0.12}>
            <StatCard
              label={t("profit")}
              icon={TrendingUp}
              value={current && <SignedAmount value={current.realizedProfit} />}
            >
              <StatComparison indicator="realizedProfit" summary={summary.data} />
            </StatCard>
          </Reveal>
          <Reveal delay={0.16}>
            <StatCard label={t("balance")} icon={Wallet} value={current && <SignedAmount value={current.balance} />}>
              <StatComparison indicator="balance" summary={summary.data} />
            </StatCard>
          </Reveal>
        </div>
        <Reveal delay={0.2}>
          <PurchasesSalesChart series={series.data} empty={empty} />
        </Reveal>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ProfitChart series={series.data} empty={empty} />
          <TrendChart series={series.data} empty={empty} />
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <TopAssets
            subject={assetSubject}
            assets={topAssets.data}
            categories={topCategories.data}
            metric={assetMetric}
            scope={scope}
            showGameContext={showGameContext}
            onSubjectChange={setAssetSubject}
            onMetricChange={setAssetMetric}
          />
          <TopServices
            subject={serviceSubject}
            services={topServices.data}
            categories={topServiceCategories.data}
            scope={scope}
            showGameContext={showGameContext}
            onSubjectChange={setServiceSubject}
          />
          <RankingCard
            title={t("topGames")}
            emptyText={t("noSales")}
            rows={topGames.data?.map(({ gameId, name, value }) => ({
              id: gameId,
              label: name,
              value,
              search: reconcileGame(scope, gameId),
            }))}
            metric={gameMetric}
            metrics={rankingMetricSchema.options}
            onMetricChange={setGameMetric}
          />
          <TopCustomers
            subject={customerSubject}
            customers={topCustomers.data}
            communities={topCommunities.data}
            metric={customerMetric}
            scope={scope}
            onSubjectChange={setCustomerSubject}
            onMetricChange={setCustomerMetric}
          />
        </div>
      </div>
      <TransactionDialog mode="create" open={creating} onOpenChange={setCreating} contextGameId={effectiveGameId} />
    </>
  );
}
