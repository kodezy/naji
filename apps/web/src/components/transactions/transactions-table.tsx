import type { TransactionDto, TransactionPage } from "@naji/schemas";
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, Pencil, Trash2 } from "lucide-react";

import { type EmptyKind, TransactionsEmpty } from "@/components/transactions/transactions-empty";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Money } from "@/components/values/money";
import { Quantity } from "@/components/values/quantity";
import { SignedAmount } from "@/components/values/signed-amount";
import { cn } from "@/shared/cn";
import { PAGE_SIZES } from "@/shared/filters/search";
import { formatDate } from "@/shared/format/date";

const ROW_HEIGHT_PX = 36;
const EMPTY_ROWS = 10;
const COLUMNS = [
  { key: "date", label: "Date", width: "w-28", align: "left" },
  { key: "type", label: "Type", width: "w-24", align: "left" },
  { key: "asset", label: "Asset", width: "", align: "left" },
  { key: "customer", label: "Customer", width: "w-36", align: "left" },
  { key: "quantity", label: "Quantity", width: "w-24", align: "right" },
  { key: "unit", label: "Unit price", width: "w-28", align: "right" },
  { key: "total", label: "Total", width: "w-28", align: "right" },
  { key: "profit", label: "Profit", width: "w-28", align: "right" },
  { key: "actions", label: "", width: "w-20", align: "left" },
] as const;

type TransactionsTableProps = {
  data: TransactionPage | undefined;
  loading: boolean;
  refreshing: boolean;
  failed: boolean;
  pageSize: number;
  hasFilters: boolean;
  hasGames: boolean;
  onRetry: () => void;
  onNew: () => void;
  onEdit: (transaction: TransactionDto) => void;
  onDelete: (transaction: TransactionDto) => void;
  onClearFilters: () => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
};

export function TransactionsTable(props: TransactionsTableProps) {
  const { data, loading, refreshing, pageSize } = props;
  const items = data?.items ?? [];
  const emptyKind = emptyStateKind(props);

  return (
    <div className="overflow-hidden rounded-lg border">
      <div className="h-0.5" aria-hidden={!refreshing}>
        {refreshing && (
          <div
            role="progressbar"
            aria-label="Loading transactions"
            className="h-full w-full animate-pulse bg-muted-foreground"
          />
        )}
      </div>
      <Table className={cn("table-fixed min-w-[960px]", refreshing && "opacity-60")}>
        <colgroup>
          {COLUMNS.map(({ key, width }) => (
            <col key={key} className={width} />
          ))}
        </colgroup>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {COLUMNS.map(({ key, label, align }) => (
              <TableHead key={key} className={cn(align === "right" && "text-right")}>
                {label || <span className="sr-only">Actions</span>}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading && <SkeletonRows count={pageSize} />}
          {!loading && emptyKind && (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={COLUMNS.length} className="p-0" style={{ height: EMPTY_ROWS * ROW_HEIGHT_PX }}>
                <TransactionsEmpty
                  kind={emptyKind}
                  hasGames={props.hasGames}
                  onClearFilters={props.onClearFilters}
                  onRetry={props.onRetry}
                  onNew={props.onNew}
                />
              </TableCell>
            </TableRow>
          )}
          {!loading &&
            !emptyKind &&
            items.map((item) => (
              <TransactionRow key={item.id} item={item} onEdit={props.onEdit} onDelete={props.onDelete} />
            ))}
        </TableBody>
      </Table>
      <PaginationFooter
        page={data?.page ?? 1}
        pageSize={pageSize}
        total={data?.total ?? 0}
        onPageChange={props.onPageChange}
        onPageSizeChange={props.onPageSizeChange}
      />
    </div>
  );
}

function emptyStateKind({ data, failed, hasFilters }: TransactionsTableProps): EmptyKind | null {
  if (failed && !data) {
    return "error";
  }

  if (data && data.items.length === 0) {
    return hasFilters ? "filtered" : "none";
  }

  return null;
}

function SkeletonRows({ count }: { count: number }) {
  return Array.from({ length: count }, (_, row) => `skeleton-${row}`).map((id) => (
    <TableRow key={id} data-slot="skeleton-row" className="hover:bg-transparent">
      {COLUMNS.map(({ key }) => (
        <TableCell key={key}>
          <Skeleton className="h-4 w-full" />
        </TableCell>
      ))}
    </TableRow>
  ));
}

type TransactionRowProps = {
  item: TransactionDto;
  onEdit: (transaction: TransactionDto) => void;
  onDelete: (transaction: TransactionDto) => void;
};

function TransactionRow({ item, onEdit, onDelete }: TransactionRowProps) {
  const isBuy = item.type === "BUY";
  const location = [item.account.name, item.world?.name].filter(Boolean).join(" · ");

  return (
    <TableRow>
      <TableCell className="tabular">{formatDate(item.occurredOn)}</TableCell>
      <TableCell>
        <Badge>
          {isBuy ? <ArrowDownLeft /> : <ArrowUpRight />}
          {isBuy ? "Buy" : "Sell"}
        </Badge>
      </TableCell>
      <TableCell className="overflow-hidden">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="truncate font-medium">{item.asset.name}</span>
          <span className="truncate text-muted-foreground">{location}</span>
        </div>
      </TableCell>
      <TableCell className="truncate">
        {item.customer?.name ?? <span className="text-muted-foreground">—</span>}
      </TableCell>
      <TableCell className="text-right">
        <Quantity value={item.quantity} />
      </TableCell>
      <TableCell className="text-right">
        <Money value={item.unitPrice} />
      </TableCell>
      <TableCell className="text-right">
        <Money value={item.total} />
      </TableCell>
      <TableCell className="text-right">
        <SignedAmount value={item.profit} />
      </TableCell>
      <TableCell>
        <div className="flex justify-end gap-0.5">
          <Button variant="ghost" size="icon-sm" aria-label="Edit transaction" onClick={() => onEdit(item)}>
            <Pencil />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Delete transaction" onClick={() => onDelete(item)}>
            <Trash2 />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}

type PaginationFooterProps = {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
};

function PaginationFooter({ page, pageSize, total, onPageChange, onPageSizeChange }: PaginationFooterProps) {
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  const hasNext = page * pageSize < total;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t px-3 py-2">
      <p className="tabular text-sm text-muted-foreground">{total === 0 ? "0 of 0" : `${first}–${last} of ${total}`}</p>
      <div className="flex items-center gap-2">
        <Select value={String(pageSize)} onValueChange={(value) => onPageSizeChange(Number(value))}>
          <SelectTrigger size="sm" aria-label="Rows per page">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAGE_SIZES.map((size) => (
              <SelectItem key={size} value={String(size)}>
                {size} / page
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft />
        </Button>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Next page"
          disabled={!hasNext}
          onClick={() => onPageChange(page + 1)}
        >
          <ChevronRight />
        </Button>
      </div>
    </div>
  );
}
