import type { TransactionDto } from "@naji/schemas";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { FilterSheet } from "@/components/filters/filter-sheet";
import { PageHeader } from "@/components/layout/page-header";
import { BulkDeleteTransactionsDialog } from "@/components/transactions/bulk-delete-transactions-dialog";
import { DeleteTransactionDialog } from "@/components/transactions/delete-transaction-dialog";
import { NewTransactionButton } from "@/components/transactions/new-transaction-button";
import { TransactionDialog } from "@/components/transactions/transaction-dialog";
import { DEFAULT_TRANSACTION_SORT, TRANSACTION_SORT_ORDERS } from "@/components/transactions/transaction-sort";
import { TransactionsTable } from "@/components/transactions/transactions-table";
import { TransactionsToolbar } from "@/components/transactions/transactions-toolbar";
import { SelectionBar } from "@/components/ui/selection-bar";
import { useGames } from "@/hooks/use-catalog";
import { useFilters } from "@/hooks/use-filters";
import { useRowSelection } from "@/hooks/use-row-selection";
import { useTableSort } from "@/hooks/use-table-sort";
import { useTransactions } from "@/hooks/use-transactions";
import { DEFAULT_PAGE_SIZE } from "@/shared/filters/search";

type Panel = { open: boolean; transaction?: TransactionDto };

export function TransactionsPage() {
  const { t } = useTranslation("layout");
  const { search, hasFilters, reset, setPage, setPageSize } = useFilters();
  const transactions = useTransactions(search);
  const games = useGames();
  const navigate = useNavigate();
  const { sort, toggle } = useTableSort(TRANSACTION_SORT_ORDERS, DEFAULT_TRANSACTION_SORT);
  const [panel, setPanel] = useState<Panel>({ open: false });
  const [deleting, setDeleting] = useState<TransactionDto>();
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const selection = useRowSelection(
    transactions.data?.items.map(({ id }) => id) ?? [],
    JSON.stringify({ ...search, expanded: undefined }),
  );

  function toggleExpanded(id: string) {
    navigate({
      to: ".",
      search: (previous) => ({ ...previous, expanded: previous.expanded === id ? undefined : id }),
      replace: true,
      resetScroll: false,
    });
  }

  function openNew() {
    setPanel({ open: true });
  }

  return (
    <>
      <PageHeader
        title={t("nav.transactions")}
        action={
          <div className="flex items-center gap-2">
            <FilterSheet />
            <NewTransactionButton compact onClick={openNew} />
          </div>
        }
      />
      <div className="flex flex-col gap-3 p-4 md:p-6">
        {selection.selected.length > 0 ? (
          <SelectionBar
            count={selection.selected.length}
            noun="transaction"
            onDelete={() => setBulkDeleting(true)}
            onClear={selection.clear}
          />
        ) : (
          <TransactionsToolbar />
        )}
        <TransactionsTable
          data={transactions.data}
          selection={selection}
          sort={sort}
          onSort={toggle}
          loading={transactions.isPending}
          refreshing={transactions.isPlaceholderData}
          failed={transactions.isError}
          pageSize={search.pageSize ?? DEFAULT_PAGE_SIZE}
          hasFilters={hasFilters}
          hasGames={(games.data?.length ?? 1) > 0}
          onRetry={() => transactions.refetch()}
          onNew={openNew}
          expandedId={search.expanded}
          onToggle={toggleExpanded}
          onEdit={(transaction) => setPanel({ open: true, transaction })}
          onDelete={setDeleting}
          onClearFilters={reset}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </div>
      <TransactionDialog
        mode={panel.transaction ? "edit" : "create"}
        transaction={panel.transaction}
        open={panel.open}
        onOpenChange={(open) => setPanel((current) => ({ ...current, open }))}
      />
      <BulkDeleteTransactionsDialog
        ids={selection.selected}
        open={bulkDeleting}
        onClose={() => setBulkDeleting(false)}
        onDeleted={selection.clear}
      />
      <DeleteTransactionDialog transaction={deleting} onClose={() => setDeleting(undefined)} />
    </>
  );
}
