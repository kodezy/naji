import { useState } from "react";
import { useTranslation } from "react-i18next";

import { FilterBar } from "@/components/filters/filter-bar";
import { SearchBox } from "@/components/filters/search-box";
import { PageHeader } from "@/components/layout/page-header";
import { InventorySummary } from "@/features/inventory/components/inventory-summary";
import { INVENTORY_SORT_ORDERS, InventoryTable } from "@/features/inventory/components/inventory-table";
import { NewTransactionButton } from "@/features/transactions/components/new-transaction-button";
import { TransactionDialog } from "@/features/transactions/form/components/transaction-dialog";
import { useGameScope } from "@/hooks/use-catalog-filters";
import { useFilters } from "@/hooks/use-filters";
import { useTableSort } from "@/hooks/use-table-sort";
import { INVENTORY_FILTER_KEYS, useInventory } from "@/shared/api/use-inventory";

export function InventoryPage() {
  const { t } = useTranslation("inventory");
  const { t: layout } = useTranslation("layout");
  const { t: filters } = useTranslation("filters");
  const { search, hasFilters, hasSecondaryFilters, resetView } = useFilters();
  const { effectiveGameId, showGameContext } = useGameScope();
  const inventory = useInventory(search);
  const { sort, toggle } = useTableSort(INVENTORY_SORT_ORDERS);
  const [creating, setCreating] = useState(false);
  const query = search.q?.toLowerCase();
  const assets = inventory.data?.filter((asset) => !query || asset.name.toLowerCase().includes(query));
  const showsPreviousGame =
    inventory.isPlaceholderData && assets?.some((asset) => asset.gameId !== effectiveGameId) === true;

  return (
    <>
      <PageHeader
        title={layout("nav.inventory")}
        action={<NewTransactionButton compact onClick={() => setCreating(true)} />}
      />
      <div className="flex flex-col gap-3 p-4 md:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <SearchBox label={t("search")} placeholder={t("searchPlaceholder")} />
          <FilterBar keys={INVENTORY_FILTER_KEYS} />
        </div>
        {assets?.length !== 0 && <InventorySummary assets={assets} />}
        <InventoryTable
          sort={sort}
          onSort={toggle}
          assets={assets}
          loading={inventory.isPending}
          refreshing={inventory.isPlaceholderData}
          failed={inventory.isError && !inventory.data}
          hasFilters={hasFilters}
          showGameContext={showGameContext || showsPreviousGame}
          clearFiltersLabel={search.gameId && !hasSecondaryFilters ? filters("clearGame") : undefined}
          onNew={() => setCreating(true)}
          onClearFilters={resetView}
          onRetry={() => inventory.refetch()}
        />
      </div>
      <TransactionDialog mode="create" contextGameId={effectiveGameId} open={creating} onOpenChange={setCreating} />
    </>
  );
}
