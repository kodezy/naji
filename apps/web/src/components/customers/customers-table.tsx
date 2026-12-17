import { type CustomerSummary, phoneSchema } from "@naji/schemas";
import {
  createColumnHelper,
  createExpandedRowModel,
  createSortedRowModel,
  rowExpandingFeature,
  rowSortingFeature,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { ExternalLink, SearchX, TriangleAlert, Users } from "lucide-react";
import { Fragment } from "react";
import { useTranslation } from "react-i18next";

import { CommunityIcon } from "@/components/communities/community-icon";
import type { CustomerSortKey } from "@/components/customers/customer-sort";
import { CustomerTransactions } from "@/components/customers/customer-transactions";
import { EmptyFrame } from "@/components/layout/empty-frame";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { RowActions } from "@/components/ui/row-actions";
import { RowExpander } from "@/components/ui/row-expander";
import { Skeleton } from "@/components/ui/skeleton";
import { SortableHead } from "@/components/ui/sortable-head";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Money } from "@/components/values/money";
import { Quantity } from "@/components/values/quantity";
import { SignedAmount } from "@/components/values/signed-amount";
import { useIsMobile } from "@/hooks/use-mobile";
import type { RowSelection } from "@/hooks/use-row-selection";
import type { SortState } from "@/hooks/use-table-sort";
import { cn } from "@/shared/cn";
import { useFormat } from "@/shared/i18n/use-format";

const COLUMNS = [
  { key: "select", labelKey: undefined, width: "w-9 md:w-10", align: "left", wide: false },
  { key: "toggle", labelKey: undefined, width: "w-9 md:w-10", align: "left", wide: false },
  { key: "name", labelKey: "customer", width: "", align: "left", wide: false },
  { key: "bought", labelKey: "bought", width: "w-32", align: "right", wide: true },
  { key: "sold", labelKey: "sold", width: "w-32", align: "right", wide: true },
  { key: "transactions", labelKey: "transactions", width: "w-32", align: "right", wide: true },
  { key: "profit", labelKey: "realizedProfit", width: "w-24 md:w-36", align: "right", wide: false },
  { key: "lastTransaction", labelKey: "lastTransaction", width: "w-36", align: "right", wide: true },
  { key: "actions", labelKey: "actions", width: "w-20", align: "left", wide: false },
] as const;

const WIDE_ONLY = "hidden md:table-cell";

const SKELETON_ROWS = ["a", "b", "c", "d", "e"];

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { text: sortFn_text, basic: sortFn_basic },
  rowExpandingFeature,
  expandedRowModel: createExpandedRowModel(),
});

const column = createColumnHelper<typeof features, CustomerSummary>();

const tableColumns = column.columns([
  column.accessor((customer) => customer.name, { id: "name", sortFn: "text" }),
  column.accessor((customer) => Number(customer.totalBought), { id: "bought", sortFn: "basic" }),
  column.accessor((customer) => Number(customer.totalSold), { id: "sold", sortFn: "basic" }),
  column.accessor((customer) => customer.transactions, { id: "transactions", sortFn: "basic" }),
  column.accessor((customer) => Number(customer.realizedProfit), { id: "profit", sortFn: "basic" }),
  column.accessor((customer) => customer.lastTransactionOn ?? undefined, {
    id: "lastTransaction",
    sortFn: "basic",
    sortUndefined: "last",
  }),
]);

const NO_CUSTOMERS: CustomerSummary[] = [];

type CustomersTableProps = {
  data: CustomerSummary[] | undefined;
  loading: boolean;
  refreshing: boolean;
  failed: boolean;
  hasFilters: boolean;
  period: { from?: string; to?: string };
  selection: RowSelection;
  sort: SortState<CustomerSortKey> | undefined;
  onSort: (key: CustomerSortKey) => void;
  onEdit: (customer: CustomerSummary) => void;
  onDelete: (customer: CustomerSummary) => void;
  onNew: () => void;
  onClearFilters: () => void;
  onRetry: () => void;
};

export function CustomersTable(props: CustomersTableProps) {
  const { t } = useTranslation("customers");
  const { data, loading, refreshing, failed, hasFilters, period, sort } = props;
  const { dateTime, phone } = useFormat();
  const span = useIsMobile() ? COLUMNS.filter(({ wide }) => !wide).length : COLUMNS.length;
  const empty = !loading && (failed ? !data : data?.length === 0);
  const table = useTable({
    features,
    columns: tableColumns,
    data: data ?? NO_CUSTOMERS,
    getRowId: (customer) => customer.id,
    getRowCanExpand: () => true,
    state: { sorting: sort ? [{ id: sort.key, desc: sort.order === "desc" }] : [] },
  });

  return (
    <div className="overflow-hidden rounded-lg border">
      <div className="h-0.5" aria-hidden={!refreshing}>
        {refreshing && (
          <div
            role="progressbar"
            aria-label={t("loading")}
            className="h-full w-full animate-pulse bg-muted-foreground"
          />
        )}
      </div>
      <Table className={cn("table-fixed", !empty && "min-w-88 md:min-w-[1000px]", refreshing && "opacity-60")}>
        <colgroup>
          {COLUMNS.map(({ key, width, wide }) => (
            <col key={key} className={cn(width, wide && "hidden md:table-column")} />
          ))}
        </colgroup>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {COLUMNS.map(({ key, labelKey, align, wide }) => {
              const className = cn(wide && WIDE_ONLY, "whitespace-normal md:whitespace-nowrap");

              if (key === "select") {
                return (
                  <TableHead key={key} className="pr-0">
                    <Checkbox
                      aria-label={t("selectAll")}
                      checked={props.selection.allChecked}
                      disabled={!data || data.length === 0}
                      onCheckedChange={props.selection.toggleAll}
                    />
                  </TableHead>
                );
              }

              if (key === "toggle" || key === "actions") {
                return (
                  <TableHead key={key} className={className}>
                    {key === "actions" && <span className="sr-only">{t("actions")}</span>}
                  </TableHead>
                );
              }

              return (
                <SortableHead
                  key={key}
                  label={labelKey ? t(labelKey) : ""}
                  align={align}
                  className={className}
                  order={sort?.key === key ? sort.order : undefined}
                  onSort={() => props.onSort(key)}
                />
              );
            })}
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading &&
            SKELETON_ROWS.map((id) => (
              <TableRow key={id} data-slot="skeleton-row" className="hover:bg-transparent">
                {COLUMNS.map(({ key, wide }) => (
                  <TableCell key={key} className={cn(wide && WIDE_ONLY)}>
                    <Skeleton className="h-4 w-full" />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          {empty && (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={span} className="h-90 p-0">
                <EmptyState
                  kind={failed ? "error" : hasFilters ? "filtered" : "none"}
                  onNew={props.onNew}
                  onClearFilters={props.onClearFilters}
                  onRetry={props.onRetry}
                />
              </TableCell>
            </TableRow>
          )}
          {!loading &&
            table.getRowModel().rows.map((row) => {
              const customer = row.original;
              const formattedPhone = customer.phone ? phone(customer.phone) : undefined;
              const savedPhone = phoneSchema.safeParse(customer.phone).data;
              const open = row.getIsExpanded();
              const detailId = `customer-${customer.id}-transactions`;

              return (
                <Fragment key={row.id}>
                  <TableRow
                    className="cursor-pointer"
                    data-state={props.selection.isSelected(customer.id) ? "selected" : undefined}
                    onClick={row.getToggleExpandedHandler()}
                  >
                    <TableCell className="pr-0" onClick={(event) => event.stopPropagation()}>
                      <Checkbox
                        aria-label={t("selectRow", { name: customer.name })}
                        checked={props.selection.isSelected(customer.id)}
                        onCheckedChange={() => props.selection.toggle(customer.id)}
                      />
                    </TableCell>
                    <TableCell className="pr-0">
                      <RowExpander
                        open={open}
                        label={t("transactionsOf", { name: customer.name })}
                        controls={detailId}
                        onToggle={() => row.toggleExpanded()}
                      />
                    </TableCell>
                    <TableCell className="overflow-hidden">
                      <div className="flex min-w-0 flex-col items-start gap-x-2 md:flex-row md:flex-wrap md:items-baseline">
                        <span className="max-w-full truncate font-medium">{customer.name}</span>
                        {savedPhone ? (
                          <a
                            href={`https://wa.me/${savedPhone.slice(1)}`}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={t("openWhatsApp", { phone: formattedPhone })}
                            title={t("openWhatsApp", { phone: formattedPhone })}
                            className="inline-flex min-h-6 min-w-0 max-w-full items-center gap-1 rounded-sm py-1 text-muted-foreground underline underline-offset-2 outline-hidden hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring md:min-h-0 md:py-0"
                            onClick={(event) => event.stopPropagation()}
                          >
                            <span className="min-w-0 truncate">{formattedPhone}</span>
                            <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
                          </a>
                        ) : (
                          formattedPhone && (
                            <span className="max-w-full truncate text-muted-foreground">{formattedPhone}</span>
                          )
                        )}
                        <CustomerCommunities communities={customer.communities} />
                      </div>
                    </TableCell>
                    <TableCell className={cn("text-right", WIDE_ONLY)}>
                      <Money value={customer.totalBought} />
                    </TableCell>
                    <TableCell className={cn("text-right", WIDE_ONLY)}>
                      <Money value={customer.totalSold} />
                    </TableCell>
                    <TableCell className={cn("text-right", WIDE_ONLY)}>
                      <Quantity value={customer.transactions} />
                    </TableCell>
                    <TableCell className="text-right">
                      <SignedAmount value={customer.realizedProfit} />
                    </TableCell>
                    <TableCell className={cn("tabular text-right", WIDE_ONLY)}>
                      {customer.lastTransactionOn ? (
                        dateTime(customer.lastTransactionOn)
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <RowActions
                        name={customer.name}
                        onEdit={() => props.onEdit(customer)}
                        onDelete={() => props.onDelete(customer)}
                      />
                    </TableCell>
                  </TableRow>
                  {open && (
                    <TableRow id={detailId} className="bg-muted/20 hover:bg-muted/20">
                      <TableCell colSpan={span} className="h-auto whitespace-normal p-0">
                        <CustomerTransactions customer={customer} period={period} />
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              );
            })}
        </TableBody>
      </Table>
    </div>
  );
}

type EmptyStateProps = {
  kind: "none" | "filtered" | "error";
  onNew: () => void;
  onClearFilters: () => void;
  onRetry: () => void;
};

function EmptyState({ kind, onNew, onClearFilters, onRetry }: EmptyStateProps) {
  const { t } = useTranslation("customers");
  const { t: filters } = useTranslation("filters");

  if (kind === "error") {
    return (
      <EmptyFrame
        icon={<TriangleAlert />}
        title={t("loadFailed")}
        description={t("loadFailedHint")}
        action={
          <Button variant="outline" onClick={onRetry}>
            {t("tryAgain")}
          </Button>
        }
      />
    );
  }

  if (kind === "filtered") {
    return (
      <EmptyFrame
        icon={<SearchX />}
        title={t("noMatches")}
        description={t("noMatchesHint")}
        action={
          <Button variant="outline" onClick={onClearFilters}>
            {filters("clearFilters")}
          </Button>
        }
      />
    );
  }

  return (
    <EmptyFrame
      icon={<Users />}
      title={t("empty")}
      description={t("emptyHint")}
      action={<Button onClick={onNew}>{t("new")}</Button>}
    />
  );
}

const VISIBLE_COMMUNITIES = 3;

function CustomerCommunities({ communities }: { communities: CustomerSummary["communities"] }) {
  if (communities.length === 0) {
    return null;
  }

  const hidden = communities.length - VISIBLE_COMMUNITIES;

  return (
    <ul className="flex items-center gap-1.5">
      {communities.slice(0, VISIBLE_COMMUNITIES).map(({ id, name, icon }) => (
        <li key={id}>
          <Tooltip>
            <TooltipTrigger asChild>
              <span role="img" aria-label={name} className="inline-flex">
                <CommunityIcon icon={icon} />
              </span>
            </TooltipTrigger>
            <TooltipContent>{name}</TooltipContent>
          </Tooltip>
        </li>
      ))}
      {hidden > 0 && <li className="text-xs text-muted-foreground">+{hidden}</li>}
    </ul>
  );
}
