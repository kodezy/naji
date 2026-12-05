import type { CustomerSummary } from "@naji/schemas";
import { Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Money } from "@/components/values/money";
import { SignedAmount } from "@/components/values/signed-amount";
import { cn } from "@/shared/cn";
import { formatDate } from "@/shared/format/date";

const COLUMNS = [
  { key: "name", label: "Customer", width: "", align: "left" },
  { key: "bought", label: "Bought", width: "w-32", align: "right" },
  { key: "sold", label: "Sold", width: "w-32", align: "right" },
  { key: "count", label: "Transactions", width: "w-32", align: "right" },
  { key: "profit", label: "Realized profit", width: "w-36", align: "right" },
  { key: "last", label: "Last transaction", width: "w-36", align: "right" },
] as const;

const SKELETON_ROWS = ["a", "b", "c", "d", "e"];

type CustomersTableProps = {
  data: CustomerSummary[] | undefined;
  loading: boolean;
  failed: boolean;
  hasFilters: boolean;
  onOpen: (customer: CustomerSummary) => void;
  onNew: () => void;
  onClearFilters: () => void;
  onRetry: () => void;
};

export function CustomersTable({
  data,
  loading,
  failed,
  hasFilters,
  onOpen,
  onNew,
  onClearFilters,
  onRetry,
}: CustomersTableProps) {
  const empty = !loading && (failed ? !data : data?.length === 0);

  return (
    <div className="overflow-hidden rounded-lg border">
      <Table className="table-fixed min-w-[820px]">
        <colgroup>
          {COLUMNS.map(({ key, width }) => (
            <col key={key} className={width} />
          ))}
        </colgroup>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {COLUMNS.map(({ key, label, align }) => (
              <TableHead key={key} className={cn(align === "right" && "text-right")}>
                {label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading &&
            SKELETON_ROWS.map((id) => (
              <TableRow key={id} data-slot="skeleton-row" className="hover:bg-transparent">
                {COLUMNS.map(({ key }) => (
                  <TableCell key={key}>
                    <Skeleton className="h-4 w-full" />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          {empty && (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={COLUMNS.length} className="h-72 p-0">
                <EmptyState
                  kind={failed ? "error" : hasFilters ? "filtered" : "none"}
                  onNew={onNew}
                  onClearFilters={onClearFilters}
                  onRetry={onRetry}
                />
              </TableCell>
            </TableRow>
          )}
          {!loading && data?.map((customer) => <CustomerRow key={customer.id} customer={customer} onOpen={onOpen} />)}
        </TableBody>
      </Table>
    </div>
  );
}

function CustomerRow({ customer, onOpen }: { customer: CustomerSummary; onOpen: (customer: CustomerSummary) => void }) {
  return (
    <TableRow>
      <TableCell className="overflow-hidden">
        <button
          type="button"
          className="flex min-w-0 items-baseline gap-2 rounded-sm text-left hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          onClick={() => onOpen(customer)}
        >
          <span className="truncate font-medium">{customer.name}</span>
          {customer.phone && <span className="truncate text-muted-foreground">{customer.phone}</span>}
        </button>
      </TableCell>
      <TableCell className="text-right">
        <Money value={customer.totalBought} />
      </TableCell>
      <TableCell className="text-right">
        <Money value={customer.totalSold} />
      </TableCell>
      <TableCell className="tabular text-right">{customer.transactions}</TableCell>
      <TableCell className="text-right">
        <SignedAmount value={customer.realizedProfit} />
      </TableCell>
      <TableCell className="tabular text-right">
        {customer.lastTransactionOn ? (
          formatDate(customer.lastTransactionOn)
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </TableCell>
    </TableRow>
  );
}

type EmptyStateProps = {
  kind: "none" | "filtered" | "error";
  onNew: () => void;
  onClearFilters: () => void;
  onRetry: () => void;
};

function EmptyState({ kind, onNew, onClearFilters, onRetry }: EmptyStateProps) {
  const copy = {
    none: ["No customers yet", "Customers are the people you trade with. Add one to see what you bought and sold."],
    filtered: ["No customers match these filters", "Try a different period or clear the filters."],
    error: ["Could not load customers", "Check your connection and try again."],
  }[kind];

  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-4 text-center whitespace-normal">
      <Users className="size-6 text-muted-foreground" />
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">{copy[0]}</p>
        <p className="max-w-sm text-sm text-muted-foreground">{copy[1]}</p>
      </div>
      {kind === "none" && <Button onClick={onNew}>New customer</Button>}
      {kind === "filtered" && (
        <Button variant="outline" onClick={onClearFilters}>
          Clear filters
        </Button>
      )}
      {kind === "error" && (
        <Button variant="outline" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
