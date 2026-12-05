import type { TransactionDto } from "@naji/schemas";
import { useState } from "react";

import { FilterSheet } from "@/components/filters/filter-sheet";
import { PageHeader } from "@/components/layout/page-header";
import { DeleteTransactionDialog } from "@/components/transactions/delete-transaction-dialog";
import { NewTransactionButton } from "@/components/transactions/new-transaction-button";
import { TransactionSheet } from "@/components/transactions/transaction-sheet";
import { TransactionsTable } from "@/components/transactions/transactions-table";
import { TransactionsToolbar } from "@/components/transactions/transactions-toolbar";
import { useGames } from "@/hooks/use-catalog";
import { useFilters } from "@/hooks/use-filters";
import { useTransactions } from "@/hooks/use-transactions";
import { DEFAULT_PAGE_SIZE } from "@/shared/filters/search";

type Panel = { open: boolean; transaction?: TransactionDto };

export function TransactionsPage() {
  const { search, hasFilters, reset, setPage, setPageSize } = useFilters();
  const transactions = useTransactions(search);
  const games = useGames();
  const [panel, setPanel] = useState<Panel>({ open: false });
  const [deleting, setDeleting] = useState<TransactionDto>();

  function openNew() {
    setPanel({ open: true });
  }

  return (
    <>
      <PageHeader
        title="Transactions"
        action={
          <div className="flex items-center gap-2">
            <FilterSheet />
            <NewTransactionButton compact onClick={openNew} />
          </div>
        }
      />
      <div className="flex flex-col gap-3 p-4 md:p-6">
        <TransactionsToolbar />
        <TransactionsTable
          data={transactions.data}
          loading={transactions.isPending}
          refreshing={transactions.isPlaceholderData}
          failed={transactions.isError}
          pageSize={search.pageSize ?? DEFAULT_PAGE_SIZE}
          hasFilters={hasFilters}
          hasGames={(games.data?.length ?? 1) > 0}
          onRetry={() => transactions.refetch()}
          onNew={openNew}
          onEdit={(transaction) => setPanel({ open: true, transaction })}
          onDelete={setDeleting}
          onClearFilters={reset}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </div>
      <TransactionSheet
        mode={panel.transaction ? "edit" : "create"}
        transaction={panel.transaction}
        open={panel.open}
        onOpenChange={(open) => setPanel((current) => ({ ...current, open }))}
      />
      <DeleteTransactionDialog transaction={deleting} onClose={() => setDeleting(undefined)} />
    </>
  );
}
