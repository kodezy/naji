import { PageHeader } from "@/components/layout/page-header";
import { NewTransactionButton } from "@/components/transactions/new-transaction-button";
import { TransactionsTable } from "@/components/transactions/transactions-table";
import { TransactionsToolbar } from "@/components/transactions/transactions-toolbar";
import { useGames } from "@/hooks/use-catalog";
import { useFilters } from "@/hooks/use-filters";
import { useTransactions } from "@/hooks/use-transactions";
import { DEFAULT_PAGE_SIZE } from "@/shared/filters/search";

export function TransactionsPage() {
  const { search, hasFilters, reset, setPage, setPageSize } = useFilters();
  const transactions = useTransactions(search);
  const games = useGames();

  return (
    <>
      <PageHeader title="Transactions" action={<NewTransactionButton />} />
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
          onClearFilters={reset}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </div>
    </>
  );
}
