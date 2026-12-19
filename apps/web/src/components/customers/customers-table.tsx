import { type CustomerSummary, phoneSchema } from "@naji/schemas";
import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { ExternalLink, SearchX, TriangleAlert, Users } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { CommunityIcon } from "@/components/communities/community-icon";
import type { CustomerSortKey } from "@/components/customers/customer-sort";
import { EmptyFrame } from "@/components/layout/empty-frame";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { RowActions } from "@/components/ui/row-actions";
import { Skeleton } from "@/components/ui/skeleton";
import { SortableHead } from "@/components/ui/sortable-head";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Money } from "@/components/values/money";
import { Quantity } from "@/components/values/quantity";
import { SignedAmount } from "@/components/values/signed-amount";
import type { RowSelection } from "@/hooks/use-row-selection";
import type { SortState } from "@/hooks/use-table-sort";
import { cn } from "@/shared/cn";
import { useFormat } from "@/shared/i18n/use-format";

const COLUMNS = [
  { key: "select", labelKey: undefined, width: "w-10", align: "left" },
  { key: "name", labelKey: "customer", width: "", align: "left" },
  { key: "bought", labelKey: "bought", width: "w-32", align: "right" },
  { key: "sold", labelKey: "sold", width: "w-32", align: "right" },
  { key: "transactions", labelKey: "transactions", width: "w-32", align: "right" },
  { key: "profit", labelKey: "realizedProfit", width: "w-36", align: "right" },
  { key: "lastTransaction", labelKey: "lastTransaction", width: "w-36", align: "right" },
  { key: "actions", labelKey: "actions", width: "w-20", align: "left" },
] as const;

const SKELETON_ROWS = ["a", "b", "c", "d", "e"];

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { text: sortFn_text, basic: sortFn_basic },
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
  selection: RowSelection;
  sort: SortState<CustomerSortKey> | undefined;
  onSort: (key: CustomerSortKey) => void;
  onEdit: (customer: CustomerSummary) => void;
  onDelete: (customer: CustomerSummary) => void;
  onNew: () => void;
  onClearFilters: () => void;
  onRetry: () => void;
  selectionBar: ReactNode;
};

export function CustomersTable(props: CustomersTableProps) {
  const { t } = useTranslation("customers");
  const { data, loading, refreshing, failed, hasFilters, sort } = props;
  const { dateTime, phone } = useFormat();
  const empty = !loading && (failed ? !data : data?.length === 0);
  const table = useTable({
    features,
    columns: tableColumns,
    data: data ?? NO_CUSTOMERS,
    getRowId: (customer) => customer.id,
    state: { sorting: sort ? [{ id: sort.key, desc: sort.order === "desc" }] : [] },
  });

  return (
    <div className="overflow-hidden rounded-lg border">
      {props.selectionBar}
      <div className="h-0.5" aria-hidden={!refreshing}>
        {refreshing && (
          <div
            role="progressbar"
            aria-label={t("loading")}
            className="h-full w-full animate-pulse bg-muted-foreground"
          />
        )}
      </div>
      <Table className={cn("table-fixed", !empty && "min-w-[1000px]", refreshing && "opacity-60")}>
        <colgroup>
          {COLUMNS.map(({ key, width }) => (
            <col key={key} className={width} />
          ))}
        </colgroup>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {COLUMNS.map(({ key, labelKey, align }) => {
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

              if (key === "actions") {
                return (
                  <TableHead key={key}>
                    <span className="sr-only">{t("actions")}</span>
                  </TableHead>
                );
              }

              return (
                <SortableHead
                  key={key}
                  label={labelKey ? t(labelKey) : ""}
                  align={align}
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
                {COLUMNS.map(({ key }) => (
                  <TableCell key={key}>
                    <Skeleton className="h-4 w-full" />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          {empty && (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={COLUMNS.length} className="h-90 p-0">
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

              return (
                <TableRow key={row.id} data-state={props.selection.isSelected(customer.id) ? "selected" : undefined}>
                  <TableCell className="pr-0">
                    <Checkbox
                      aria-label={t("selectRow", { name: customer.name })}
                      checked={props.selection.isSelected(customer.id)}
                      onCheckedChange={() => props.selection.toggle(customer.id)}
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
                  <TableCell className="text-right">
                    <Money value={customer.totalBought} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Money value={customer.totalSold} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Quantity value={customer.transactions} />
                  </TableCell>
                  <TableCell className="text-right">
                    <SignedAmount value={customer.realizedProfit} />
                  </TableCell>
                  <TableCell className="tabular text-right">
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
