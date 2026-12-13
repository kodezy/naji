import { useState } from "react";
import { useTranslation } from "react-i18next";

import { FilterBar } from "@/components/filters/filter-bar";
import { FilterSheet } from "@/components/filters/filter-sheet";
import { SearchBox } from "@/components/filters/search-box";
import { INVENTORY_SORT_ORDERS, InventoryTable } from "@/components/inventory/inventory-table";
import { PageHeader } from "@/components/layout/page-header";
import { NewTransactionButton } from "@/components/transactions/new-transaction-button";
import { TransactionDialog } from "@/components/transactions/transaction-dialog";
import { useFilters } from "@/hooks/use-filters";
import { INVENTORY_FILTER_KEYS, useInventory } from "@/hooks/use-inventory";
import { useTableSort } from "@/hooks/use-table-sort";

export function InventoryPage() {
  const { t } = useTranslation("inventory");
  const { t: layout } = useTranslation("layout");
  const { search, reset } = useFilters();
  const inventory = useInventory(search);
  const { sort, toggle } = useTableSort(INVENTORY_SORT_ORDERS);
  const [creating, setCreating] = useState(false);
  const query = search.q?.toLowerCase();
  const assets = inventory.data?.filter((asset) => !query || asset.name.toLowerCase().includes(query));
  const hasFilters = query !== undefined || INVENTORY_FILTER_KEYS.some((key) => search[key] !== undefined);

  return (
    <>
      <PageHeader
        title={layout("nav.inventory")}
        action={
          <div className="flex items-center gap-2">
            <FilterSheet keys={INVENTORY_FILTER_KEYS} />
            <NewTransactionButton compact onClick={() => setCreating(true)} />
          </div>
        }
      />
      <div className="flex flex-col gap-3 p-4 md:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <SearchBox label={t("search")} placeholder={t("searchPlaceholder")} />
          <FilterBar keys={INVENTORY_FILTER_KEYS} />
        </div>
        <InventoryTable
          sort={sort}
          onSort={toggle}
          assets={assets}
          loading={inventory.isPending}
          refreshing={inventory.isPlaceholderData}
          failed={inventory.isError}
          hasFilters={hasFilters}
          onNew={() => setCreating(true)}
          onClearFilters={reset}
          onRetry={() => inventory.refetch()}
        />
      </div>
      <TransactionDialog mode="create" open={creating} onOpenChange={setCreating} />
    </>
  );
}
