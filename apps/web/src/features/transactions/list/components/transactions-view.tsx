import {
  DEFAULT_PAGE_SIZE,
  type RecordKind,
  type ServiceStatus,
  type ServiceTransactionDto,
  type TransactionDto,
} from "@naji/schemas";
import { useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { SelectionBar } from "@/components/ui/selection-bar";
import { useTransactionLocation, useTransactions } from "@/features/transactions/api/use-transactions";
import { TransactionDialog } from "@/features/transactions/form/components/transaction-dialog";
import { BulkDeleteTransactionsDialog } from "@/features/transactions/list/components/bulk-delete-transactions-dialog";
import { CompleteServiceDialog } from "@/features/transactions/list/components/complete-service-dialog";
import { DeleteTransactionDialog } from "@/features/transactions/list/components/delete-transaction-dialog";
import type { EmptyCopy } from "@/features/transactions/list/components/transactions-empty";
import { type TableLayout, TransactionsTable } from "@/features/transactions/list/components/transactions-table";
import { DEFAULT_TRANSACTION_SORT, TRANSACTION_SORT_ORDERS } from "@/features/transactions/list/utils/transaction-sort";
import { useGameScope } from "@/hooks/use-catalog-filters";
import { useFilters } from "@/hooks/use-filters";
import { useRowSelection } from "@/hooks/use-row-selection";
import { useTableSort } from "@/hooks/use-table-sort";
import { parseIds } from "@/shared/filters/ids";

type Panel = { open: boolean; transaction?: TransactionDto; kind?: RecordKind };

type TransactionsViewProps = {
  title: string;
  layout: TableLayout;
  emptyCopy?: EmptyCopy;
  recordKind?: RecordKind;
  status?: ServiceStatus;
  newKind?: RecordKind;
  toolbar: ReactNode;
  summary?: ReactNode;
  tabs?: ReactNode;
  action: (open: () => void) => ReactNode;
};

export function TransactionsView({
  title,
  layout,
  emptyCopy,
  recordKind,
  status,
  newKind,
  toolbar,
  summary,
  tabs,
  action,
}: TransactionsViewProps) {
  const { t: filters } = useTranslation("filters");
  const { t: trade } = useTranslation("transactions");
  const { search, hasFilters, hasSecondaryFilters, resetView, setPage, setPageSize } = useFilters();
  const { effectiveGameId, gameCatalog } = useGameScope();
  const navigate = useNavigate();
  const { sort, toggle } = useTableSort(TRANSACTION_SORT_ORDERS, DEFAULT_TRANSACTION_SORT, true);
  const sorted = sort?.key === search.sort ? { ...search, order: sort?.order } : { ...search, sort: undefined };
  const requestSearch = { ...sorted, status };
  const scope = { recordKind };
  const transactions = useTransactions(requestSearch, true, scope);
  const router = useRouter();
  const href = useLocation({ select: (location) => location.href });
  const [disclosure, setDisclosure] = useState<{ href: string; ids?: ReadonlySet<string> }>({ href });
  const manualIds = disclosure.href === href ? disclosure.ids : undefined;
  const linkedIds = parseIds(search.expanded);
  const linkedId = manualIds === undefined && linkedIds.length === 1 ? linkedIds[0] : undefined;
  const openIds = manualIds ?? new Set(linkedIds);

  if (disclosure.href !== href) {
    setDisclosure({ href });
  }

  const linkedDetails = useRef<HTMLTableRowElement>(null);
  const revealedId = useRef<string>(undefined);
  const expandedOnPage =
    transactions.isSuccess &&
    !transactions.isPlaceholderData &&
    transactions.data.items.some(({ id }) => id === linkedId);
  const missingExpanded =
    transactions.isSuccess &&
    !transactions.isFetching &&
    linkedId !== undefined &&
    revealedId.current !== linkedId &&
    !expandedOnPage;
  const locatingId = missingExpanded && search.page === undefined ? linkedId : undefined;
  const location = useTransactionLocation(requestSearch, locatingId, scope);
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
    if (!linkedId) {
      revealedId.current = undefined;

      return;
    }

    const details = linkedDetails.current;
    if (expandedOnPage && details && revealedId.current !== linkedId) {
      revealedId.current = linkedId;
      details.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [linkedId, expandedOnPage]);

  const [panel, setPanel] = useState<Panel>({ open: false });
  const [deleting, setDeleting] = useState<TransactionDto>();
  const [completing, setCompleting] = useState<ServiceTransactionDto>();
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const selection = useRowSelection(
    transactions.data?.items.map(({ id }) => id) ?? [],
    JSON.stringify({ ...search, expanded: undefined }),
  );

  function toggleExpanded(id: string) {
    if (transactions.isPlaceholderData) {
      return;
    }

    setDisclosure((current) => {
      const ids = new Set(current.ids ?? linkedIds);
      if (ids.has(id)) {
        ids.delete(id);
      } else {
        ids.add(id);
      }

      return { href, ids };
    });
  }

  function openNew() {
    setPanel({ open: true, kind: newKind });
  }

  const selectionBar = selection.selected.length > 0 && (
    <SelectionBar
      count={selection.selected.length}
      kind="transaction"
      onDelete={() => setBulkDeleting(true)}
      onClear={selection.clear}
    />
  );

  return (
    <>
      <PageHeader title={title} action={action(openNew)} />
      <div className="flex flex-col gap-3 p-4 md:p-6">
        {toolbar}
        {summary}
        {tabs}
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
          selectionBar={selectionBar}
          data={transactions.data}
          selection={selection}
          sort={sort}
          onSort={toggle}
          loading={transactions.isPending}
          refreshing={transactions.isPlaceholderData}
          failed={transactions.isError && !transactions.data}
          layout={layout}
          emptyCopy={emptyCopy}
          pageSize={search.pageSize ?? DEFAULT_PAGE_SIZE}
          hasFilters={hasFilters}
          hasGames={(gameCatalog.data?.length ?? 1) > 0}
          onRetry={() => transactions.refetch()}
          onNew={openNew}
          openIds={openIds}
          linkedDetails={linkedId ? { id: linkedId, ref: linkedDetails } : undefined}
          onToggle={toggleExpanded}
          onEdit={(transaction) => setPanel({ open: true, transaction })}
          onComplete={setCompleting}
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
        initialKind={panel.kind}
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
      <CompleteServiceDialog transaction={completing} onClose={() => setCompleting(undefined)} />
      <DeleteTransactionDialog transaction={deleting} onClose={() => setDeleting(undefined)} />
    </>
  );
}
