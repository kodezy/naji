import type { ServiceTransactionDto, TransactionDto, TransactionPage, TransactionSort } from "@naji/schemas";
import { Check, ChevronLeft, ChevronRight, Paperclip } from "lucide-react";
import type { Ref } from "react";
import { useTranslation } from "react-i18next";

import { CategoryIcon } from "@/components/categories/category-icon";
import { recordDisplay } from "@/components/transactions/record-display";
import { ServiceStatusLabel } from "@/components/transactions/service-status";
import { TransactionDetails } from "@/components/transactions/transaction-details";
import { TRANSACTION_SORT_ORDERS } from "@/components/transactions/transaction-sort";
import { type EmptyCopy, type EmptyKind, TransactionsEmpty } from "@/components/transactions/transactions-empty";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { RowActions } from "@/components/ui/row-actions";
import { RowExpander } from "@/components/ui/row-expander";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { SortableHead } from "@/components/ui/sortable-head";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Money } from "@/components/values/money";
import { Quantity } from "@/components/values/quantity";
import { SignedAmount } from "@/components/values/signed-amount";
import { TypeBadge } from "@/components/values/type-badge";
import { useGames } from "@/hooks/use-catalog";
import type { RowSelection } from "@/hooks/use-row-selection";
import type { SortState } from "@/hooks/use-table-sort";
import { cn } from "@/shared/cn";
import { PAGE_SIZES } from "@/shared/filters/search";
import { useFormat } from "@/shared/i18n/use-format";

const ROW_HEIGHT_PX = 36;
const EMPTY_ROWS = 10;
const COLUMNS = [
  { key: "select", labelKey: undefined, width: "w-10", align: "left" },
  { key: "toggle", labelKey: undefined, width: "w-10", align: "left" },
  { key: "occurredOn", labelKey: "date", width: "w-34", align: "left" },
  { key: "type", labelKey: "type", width: "w-24", align: "left" },
  { key: "game", labelKey: "game", width: "w-28", align: "left" },
  { key: "asset", labelKey: "recordName", width: "w-44", align: "left" },
  { key: "account", labelKey: "account", width: "w-28", align: "left" },
  { key: "server", labelKey: "server", width: "w-24", align: "left" },
  { key: "customer", labelKey: "customer", width: "w-28", align: "left" },
  { key: "quantity", labelKey: "quantity", width: "w-18", align: "right" },
  { key: "unitPrice", labelKey: "unitPrice", width: "w-24", align: "right" },
  { key: "total", labelKey: "total", width: "w-24", align: "right" },
  { key: "profit", labelKey: "profit", width: "w-24", align: "right" },
  { key: "actions", labelKey: "actions", width: "w-20", align: "left" },
] as const;

const SERVICE_COLUMNS = [
  { key: "select", labelKey: undefined, width: "w-10", align: "left" },
  { key: "toggle", labelKey: undefined, width: "w-10", align: "left" },
  { key: "startedAt", labelKey: "startedAt", width: "w-36", align: "left" },
  { key: "completedAt", labelKey: "completedAt", width: "w-36", align: "left" },
  { key: "asset", labelKey: "service", width: "w-44", align: "left" },
  { key: "status", labelKey: "status", width: "w-32", align: "left" },
  { key: "customer", labelKey: "customer", width: "w-36", align: "left" },
  { key: "game", labelKey: "game", width: "w-36", align: "left" },
  { key: "price", labelKey: "priceOrRate", width: "w-28", align: "right" },
  { key: "total", labelKey: "total", width: "w-24", align: "right" },
  { key: "actions", labelKey: "actions", width: "w-28", align: "left" },
] as const;

export type TableLayout = "transactions" | "services";

type Column = {
  key: string;
  labelKey: (typeof COLUMNS)[number]["labelKey"] | (typeof SERVICE_COLUMNS)[number]["labelKey"];
  width: string;
  align: "left" | "right";
};

type TransactionsTableProps = {
  layout?: TableLayout;
  emptyCopy?: EmptyCopy;
  sort: SortState<TransactionSort> | undefined;
  onSort: (key: TransactionSort) => void;
  data: TransactionPage | undefined;
  loading: boolean;
  refreshing: boolean;
  failed: boolean;
  pageSize: number;
  hasFilters: boolean;
  hasGames: boolean;
  onRetry: () => void;
  onNew: () => void;
  selection: RowSelection;
  openIds: ReadonlySet<string>;
  linkedDetails?: { id: string; ref: Ref<HTMLTableRowElement> };
  onToggle: (id: string) => void;
  onEdit: (transaction: TransactionDto) => void;
  onComplete?: (transaction: ServiceTransactionDto) => void;
  onDelete: (transaction: TransactionDto) => void;
  clearFiltersLabel?: string;
  onClearFilters: () => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
};

export function TransactionsTable(props: TransactionsTableProps) {
  const { t } = useTranslation("transactions");
  const { data, loading, refreshing, pageSize, sort } = props;
  const items = data?.items ?? [];
  const services = props.layout === "services";
  const columns: readonly Column[] = services ? SERVICE_COLUMNS : COLUMNS;
  const emptyKind = emptyStateKind(props);
  const games = useGames().data ?? [];
  const gameNames = new Map(games.map((game) => [game.id, game.name]));

  return (
    <div className="@container overflow-hidden rounded-lg border">
      <div className="h-0.5" aria-hidden={!refreshing}>
        {refreshing && (
          <div
            role="progressbar"
            aria-label={t("loading")}
            className="h-full w-full animate-pulse bg-muted-foreground"
          />
        )}
      </div>
      <Table
        className={cn(
          "table-fixed",
          !emptyKind && (services ? "min-w-[1280px]" : "min-w-[1360px]"),
          refreshing && "opacity-60",
        )}
      >
        <colgroup>
          {columns.map(({ key, width }) => (
            <col key={key} className={width} />
          ))}
        </colgroup>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {columns.map(({ key, labelKey, align }) =>
              key === "select" ? (
                <TableHead key={key} className="pr-0">
                  <Checkbox
                    aria-label={t("selectAll")}
                    checked={props.selection.allChecked}
                    disabled={items.length === 0}
                    onCheckedChange={props.selection.toggleAll}
                  />
                </TableHead>
              ) : key in TRANSACTION_SORT_ORDERS ? (
                <SortableHead
                  key={key}
                  label={labelKey ? t(labelKey) : ""}
                  align={align}
                  order={sort?.key === key ? sort.order : undefined}
                  onSort={() => props.onSort(key as TransactionSort)}
                />
              ) : (
                <TableHead key={key} className={align === "right" ? "text-right" : undefined}>
                  {key === "actions" ? <span className="sr-only">{t("actions")}</span> : labelKey && t(labelKey)}
                </TableHead>
              ),
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading && <SkeletonRows count={pageSize} columns={columns} />}
          {!loading && emptyKind && (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={columns.length} className="p-0" style={{ height: EMPTY_ROWS * ROW_HEIGHT_PX }}>
                <div className="sticky left-0 h-full w-[calc(100cqw-2px)] max-w-full">
                  <TransactionsEmpty
                    copy={props.emptyCopy}
                    kind={emptyKind}
                    hasGames={props.hasGames}
                    clearFiltersLabel={props.clearFiltersLabel}
                    onClearFilters={props.onClearFilters}
                    onRetry={props.onRetry}
                    onNew={props.onNew}
                  />
                </div>
              </TableCell>
            </TableRow>
          )}
          {!loading &&
            !emptyKind &&
            items.map((item) => (
              <TransactionRow
                key={item.id}
                item={item}
                columnCount={columns.length}
                services={services}
                gameName={gameNames.get(item.gameId)}
                open={!refreshing && props.openIds.has(item.id)}
                detailsRef={props.linkedDetails?.id === item.id ? props.linkedDetails.ref : undefined}
                selected={props.selection.isSelected(item.id)}
                onSelect={props.selection.toggle}
                onToggle={props.onToggle}
                onEdit={props.onEdit}
                onComplete={props.onComplete}
                onDelete={props.onDelete}
              />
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

function SkeletonRows({ count, columns }: { count: number; columns: readonly Column[] }) {
  return Array.from({ length: count }, (_, row) => `skeleton-${row}`).map((id) => (
    <TableRow key={id} data-slot="skeleton-row" className="hover:bg-transparent">
      {columns.map(({ key }) => (
        <TableCell key={key}>
          <Skeleton className="h-4 w-full" />
        </TableCell>
      ))}
    </TableRow>
  ));
}

type TransactionRowProps = {
  item: TransactionDto;
  columnCount: number;
  services: boolean;
  gameName: string | undefined;
  open: boolean;
  detailsRef?: Ref<HTMLTableRowElement>;
  selected: boolean;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
  onEdit: (transaction: TransactionDto) => void;
  onComplete?: (transaction: ServiceTransactionDto) => void;
  onDelete: (transaction: TransactionDto) => void;
};

function Empty() {
  return <span className="tabular text-muted-foreground">—</span>;
}

function NameCell({ value }: { value: string | undefined }) {
  return <TableCell className="truncate">{value ?? <span className="text-muted-foreground">—</span>}</TableCell>;
}

function TransactionRow({
  item,
  columnCount,
  services,
  gameName,
  open,
  detailsRef,
  selected,
  onSelect,
  onToggle,
  onEdit,
  onComplete,
  onDelete,
}: TransactionRowProps) {
  const { t } = useTranslation("transactions");
  const { dateTime } = useFormat();
  const detailId = `transaction-${item.id}-details`;
  const { name } = recordDisplay(item);
  const label =
    item.recordKind === "SERVICE"
      ? t("serviceLabel", { name })
      : t(item.type === "BUY" ? "buyAsset" : "sellAsset", { name });

  return (
    <>
      <TableRow
        className="cursor-pointer"
        data-state={selected ? "selected" : undefined}
        onClick={() => onToggle(item.id)}
      >
        <TableCell className="pr-0" onClick={(event) => event.stopPropagation()}>
          <Checkbox
            aria-label={t("selectRow", { label })}
            checked={selected}
            onCheckedChange={() => onSelect(item.id)}
          />
        </TableCell>
        <TableCell className="pr-0">
          <RowExpander
            open={open}
            label={t("detailsOf", { label })}
            controls={detailId}
            onToggle={() => onToggle(item.id)}
          />
        </TableCell>
        {services && item.recordKind === "SERVICE" ? (
          <ServiceCells item={item} gameName={gameName} />
        ) : (
          <>
            <TableCell className="tabular">{dateTime(item.occurredOn)}</TableCell>
            <TableCell>
              <TypeBadge type={item.recordKind === "SERVICE" ? "SERVICE" : item.type} />
            </TableCell>
            <NameCell value={gameName} />
            <TableCell className="overflow-hidden">
              <div className="flex min-w-0 items-center gap-2">
                <span className="truncate font-medium">{name}</span>
                {item.recordKind === "SERVICE" && (
                  <ServiceStatusLabel status={item.status} className="shrink-0 text-xs text-muted-foreground" />
                )}
                {item.media.length > 0 && (
                  <span
                    role="img"
                    aria-label={t("rowAttachments", { count: item.media.length })}
                    className="inline-flex shrink-0 text-muted-foreground"
                  >
                    <Paperclip aria-hidden className="size-3.5" />
                  </span>
                )}
              </div>
            </TableCell>
            <NameCell value={item.account?.name} />
            <NameCell value={item.server?.name} />
            <TableCell className="truncate">
              {item.customer?.name ?? <span className="text-muted-foreground">—</span>}
            </TableCell>
            <TableCell className="text-right">
              {item.recordKind === "SERVICE" ? <Empty /> : <Quantity value={item.quantity} />}
            </TableCell>
            <TableCell className="text-right">
              {item.recordKind === "SERVICE" ? <Empty /> : <Money value={item.unitPrice} />}
            </TableCell>
            <TableCell className="text-right">
              {item.total === null ? <Empty /> : <Money value={item.total} />}
            </TableCell>
            <TableCell className="text-right">
              <SignedAmount value={item.profit} />
            </TableCell>
          </>
        )}
        <TableCell>
          <RowActions
            name={label}
            leading={
              services && item.recordKind === "SERVICE" && item.status === "IN_PROGRESS" && onComplete ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("completeLabel", { name: label })}
                      onClick={(event) => {
                        event.stopPropagation();
                        onComplete(item);
                      }}
                    >
                      <Check />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{t("complete")}</TooltipContent>
                </Tooltip>
              ) : undefined
            }
            onEdit={() => onEdit(item)}
            onDelete={() => onDelete(item)}
          />
        </TableCell>
      </TableRow>
      {open && (
        <TableRow id={detailId} ref={detailsRef} className="bg-muted/20 hover:bg-muted/20">
          <TableCell colSpan={columnCount} className="h-auto whitespace-normal p-0">
            <TransactionDetails transaction={item} />
          </TableCell>
        </TableRow>
      )}
    </>
  );
}

function ServiceCells({ item, gameName }: { item: ServiceTransactionDto; gameName: string | undefined }) {
  const { t } = useTranslation("transactions");
  const { dateTime, money } = useFormat();

  return (
    <>
      <TableCell className="tabular">{dateTime(item.startedAt)}</TableCell>
      <TableCell className="tabular">
        {item.completedAt ? dateTime(item.completedAt) : <span className="text-muted-foreground">—</span>}
      </TableCell>
      <TableCell className="overflow-hidden">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate font-medium">{item.name}</span>
          <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
            <CategoryIcon icon={item.serviceType.icon} className="size-3.5" />
            {item.serviceType.name}
          </span>
          {item.media.length > 0 && (
            <span
              role="img"
              aria-label={t("rowAttachments", { count: item.media.length })}
              className="inline-flex shrink-0 text-muted-foreground"
            >
              <Paperclip aria-hidden className="size-3.5" />
            </span>
          )}
        </div>
      </TableCell>
      <TableCell className={item.status === "CANCELED" ? "text-muted-foreground" : undefined}>
        <ServiceStatusLabel status={item.status} />
      </TableCell>
      <TableCell className="truncate">
        {item.customer?.name ?? <span className="text-muted-foreground">—</span>}
      </TableCell>
      <NameCell value={gameName} />
      <TableCell className="text-right tabular">
        {item.pricing === "HOURLY" ? t("perHour", { value: money(item.price) }) : <Money value={item.price} />}
      </TableCell>
      <TableCell className="text-right">
        {item.status === "COMPLETED" && item.total !== null ? <Money value={item.total} /> : <Empty />}
      </TableCell>
    </>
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
  const { t } = useTranslation("transactions");
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  const hasNext = page * pageSize < total;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t px-3 py-2">
      <p className="tabular text-sm text-muted-foreground">
        {total === 0 ? t("emptyRange") : t("range", { first, last, total })}
      </p>
      <div className="flex items-center gap-2">
        <Select value={String(pageSize)} onValueChange={(value) => onPageSizeChange(Number(value))}>
          <SelectTrigger size="sm" aria-label={t("rowsPerPage")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAGE_SIZES.map((size) => (
              <SelectItem key={size} value={String(size)}>
                {t("perPage", { count: size })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={t("previousPage")}
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft />
        </Button>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={t("nextPage")}
          disabled={!hasNext}
          onClick={() => onPageChange(page + 1)}
        >
          <ChevronRight />
        </Button>
      </div>
    </div>
  );
}
