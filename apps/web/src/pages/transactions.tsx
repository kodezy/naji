import { DEFAULT_PAGE_SIZE, type TransactionDto } from "@naji/schemas";
import { useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { PageHeader } from "@/components/layout/page-header";
import { BulkDeleteTransactionsDialog } from "@/components/transactions/bulk-delete-transactions-dialog";
import { DeleteTransactionDialog } from "@/components/transactions/delete-transaction-dialog";
import { NewTransactionButton } from "@/components/transactions/new-transaction-button";
import { TransactionDialog } from "@/components/transactions/transaction-dialog";
import { DEFAULT_TRANSACTION_SORT, TRANSACTION_SORT_ORDERS } from "@/components/transactions/transaction-sort";
import { TransactionsTable } from "@/components/transactions/transactions-table";
import { TransactionsToolbar } from "@/components/transactions/transactions-toolbar";
import { Button } from "@/components/ui/button";
import { SelectionBar } from "@/components/ui/selection-bar";
import { useGameScope } from "@/hooks/use-catalog-filters";
import { useFilters } from "@/hooks/use-filters";
import { useRowSelection } from "@/hooks/use-row-selection";
import { useTableSort } from "@/hooks/use-table-sort";
import { useTransactionLocation, useTransactions } from "@/hooks/use-transactions";

type Panel = { open: boolean; transaction?: TransactionDto };

export function TransactionsPage() {
  const { t } = useTranslation("layout");
  const { t: filters } = useTranslation("filters");
  const { t: trade } = useTranslation("transactions");
  const { search, hasFilters, hasSecondaryFilters, resetView, setPage, setPageSize } = useFilters();
  const transactions = useTransactions(search);
  const { effectiveGameId, gameCatalog } = useGameScope();
  const navigate = useNavigate();
  const { sort, toggle } = useTableSort(TRANSACTION_SORT_ORDERS, DEFAULT_TRANSACTION_SORT, true);
  const router = useRouter();
  const href = useLocation({ select: (location) => location.href });
  const expandedId = search.expanded;
  const expandedDetails = useRef<HTMLTableRowElement>(null);
  const revealedId = useRef<string>(undefined);
  const expandedOnPage =
    transactions.isSuccess &&
    !transactions.isPlaceholderData &&
    transactions.data.items.some(({ id }) => id === expandedId);
  const missingExpanded =
    transactions.isSuccess && !transactions.isFetching && expandedId !== undefined && !expandedOnPage;
  const locatingId = missingExpanded && search.page === undefined ? expandedId : undefined;
  const location = useTransactionLocation(search, locatingId);
  const locationReady = location.isSuccess && !location.isFetching;
  const locatedPage = locationReady ? location.data?.page : undefined;
  const linkUnavailable =
    missingExpanded &&
    (search.page !== undefined || (locationReady && (locatedPage === undefined || locatedPage === 1)));

  useEffect(() => {
    if (locatingId && locatedPage && locatedPage > 1 && router.latestLocation.href === href) {
      void navigate({
        to: ".",
        search: (previous) => ({ ...previous, page: locatedPage }),
        resetScroll: false,
        replace: true,
      });
    }
  }, [href, locatedPage, locatingId, navigate, router]);
  useEffect(() => {
    if (!expandedId) {
      revealedId.current = undefined;

      return;
    }

    const details = expandedDetails.current;
    if (expandedOnPage && details && revealedId.current !== expandedId) {
      revealedId.current = expandedId;
      details.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [expandedId, expandedOnPage]);

  const [panel, setPanel] = useState<Panel>({ open: false });
  const [deleting, setDeleting] = useState<TransactionDto>();
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const selection = useRowSelection(
    transactions.data?.items.map(({ id }) => id) ?? [],
    JSON.stringify({ ...search, expanded: undefined }),
  );

  function toggleExpanded(id: string) {
    revealedId.current = id;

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
      <PageHeader title={t("nav.transactions")} action={<NewTransactionButton compact onClick={openNew} />} />
      <div className="flex flex-col gap-3 p-4 md:p-6">
        {selection.selected.length > 0 ? (
          <SelectionBar
            count={selection.selected.length}
            kind="transaction"
            onDelete={() => setBulkDeleting(true)}
            onClear={selection.clear}
          />
        ) : (
          <TransactionsToolbar />
        )}
        {(linkUnavailable || (locatingId && location.isError)) && (
          <div role="status" className="flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-sm">
            {trade(linkUnavailable ? "linkedUnavailable" : "linkedLoadFailed")}
            {!linkUnavailable && (
              <Button variant="outline" size="sm" disabled={location.isFetching} onClick={() => location.refetch()}>
                {trade("tryAgain")}
              </Button>
            )}
          </div>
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
          hasGames={(gameCatalog.data?.length ?? 1) > 0}
          onRetry={() => transactions.refetch()}
          onNew={openNew}
          expandedId={expandedId}
          expandedDetailsRef={expandedDetails}
          onToggle={toggleExpanded}
          onEdit={(transaction) => setPanel({ open: true, transaction })}
          onDelete={setDeleting}
          clearFiltersLabel={search.gameId && !hasSecondaryFilters ? filters("clearGame") : undefined}
          onClearFilters={resetView}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </div>
      <TransactionDialog
        mode={panel.transaction ? "edit" : "create"}
        transaction={panel.transaction}
        contextGameId={effectiveGameId}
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
