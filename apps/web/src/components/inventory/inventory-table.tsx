import type { InventoryAsset, InventoryStock, SortOrder } from "@naji/schemas";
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
import { Boxes, SearchX, TriangleAlert } from "lucide-react";
import { Fragment } from "react";
import { useTranslation } from "react-i18next";

import { CategoryIcon } from "@/components/categories/category-icon";
import { EmptyFrame } from "@/components/layout/empty-frame";
import { NewTransactionButton } from "@/components/transactions/new-transaction-button";
import { Button } from "@/components/ui/button";
import { RowExpander } from "@/components/ui/row-expander";
import { Skeleton } from "@/components/ui/skeleton";
import { SortableHead } from "@/components/ui/sortable-head";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Money } from "@/components/values/money";
import { Quantity } from "@/components/values/quantity";
import type { SortState } from "@/hooks/use-table-sort";
import { cn } from "@/shared/cn";

const COLUMNS = [
  { key: "toggle", labelKey: undefined, width: "w-10", align: "left" },
  { key: "asset", labelKey: "asset", width: "", align: "left" },
  { key: "quantity", labelKey: "quantity", width: "w-28", align: "right" },
  { key: "averageCost", labelKey: "averageCost", width: "w-36", align: "right" },
  { key: "cost", labelKey: "cost", width: "w-36", align: "right" },
] as const;

type InventorySortKey = "asset" | "quantity" | "averageCost" | "cost";

export const INVENTORY_SORT_ORDERS: Record<InventorySortKey, SortOrder> = {
  asset: "asc",
  quantity: "desc",
  averageCost: "desc",
  cost: "desc",
};

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { text: sortFn_text, basic: sortFn_basic },
  rowExpandingFeature,
  expandedRowModel: createExpandedRowModel(),
});

const column = createColumnHelper<typeof features, InventoryAsset>();

const tableColumns = column.columns([
  column.accessor((asset) => asset.name, { id: "asset", sortFn: "text" }),
  column.accessor((asset) => asset.quantity, { id: "quantity", sortFn: "basic" }),
  column.accessor((asset) => (asset.averageCost === null ? undefined : Number(asset.averageCost)), {
    id: "averageCost",
    sortFn: "basic",
    sortUndefined: "last",
  }),
  column.accessor((asset) => Number(asset.cost), { id: "cost", sortFn: "basic" }),
]);

const NO_ASSETS: InventoryAsset[] = [];

const SKELETON_ROWS = ["a", "b", "c", "d", "e"];

type InventoryTableProps = {
  sort: SortState<InventorySortKey> | undefined;
  onSort: (key: InventorySortKey) => void;
  assets: InventoryAsset[] | undefined;
  loading: boolean;
  refreshing: boolean;
  failed: boolean;
  hasFilters: boolean;
  onNew: () => void;
  onClearFilters: () => void;
  onRetry: () => void;
};

export function InventoryTable(props: InventoryTableProps) {
  const { t } = useTranslation("inventory");
  const { assets, loading, refreshing, failed, sort } = props;
  const table = useTable({
    features,
    columns: tableColumns,
    data: assets ?? NO_ASSETS,
    getRowId: (asset) => asset.assetId,
    getRowCanExpand: () => true,
    state: { sorting: sort ? [{ id: sort.key, desc: sort.order === "desc" }] : [] },
  });
  const rows = table.getRowModel().rows;
  const empty = !loading && (failed || assets?.length === 0);

  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table className={cn("table-fixed transition-opacity", !empty && "min-w-[640px]", refreshing && "opacity-60")}>
        <colgroup>
          {COLUMNS.map(({ key, width }) => (
            <col key={key} className={width} />
          ))}
        </colgroup>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {COLUMNS.map(({ key, labelKey, align }) =>
              key === "toggle" ? (
                <TableHead key={key} />
              ) : (
                <SortableHead
                  key={key}
                  label={t(labelKey)}
                  align={align}
                  order={sort?.key === key ? sort.order : undefined}
                  onSort={() => props.onSort(key)}
                />
              ),
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading &&
            SKELETON_ROWS.map((id) => (
              <TableRow key={id} className="hover:bg-transparent">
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
                <InventoryEmpty {...props} />
              </TableCell>
            </TableRow>
          )}
          {!loading &&
            !failed &&
            rows.map((row) => {
              const asset = row.original;
              const open = row.getIsExpanded();
              const stockIds = asset.stocks.map((_, index) => `stock-${asset.assetId}-${index}`);

              return (
                <Fragment key={row.id}>
                  <TableRow className="cursor-pointer" onClick={() => row.toggleExpanded()}>
                    <TableCell className="pr-0">
                      <RowExpander
                        open={open}
                        label={t("stockOf", { name: asset.name })}
                        controls={stockIds.join(" ")}
                        onToggle={() => row.toggleExpanded()}
                      />
                    </TableCell>
                    <TableCell>
                      <span className="flex min-w-0 items-center gap-2">
                        <CategoryIcon icon={asset.categoryIcon} />
                        <span className="truncate font-medium">{asset.name}</span>
                        <span className="hidden truncate text-muted-foreground md:inline">{asset.game}</span>
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Quantity value={asset.quantity} />
                    </TableCell>
                    <TableCell className="text-right">
                      {asset.averageCost ? <Money value={asset.averageCost} /> : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <Money value={asset.cost} />
                    </TableCell>
                  </TableRow>
                  {open &&
                    asset.stocks.map((stock, index) => (
                      <TableRow
                        key={`${stock.accountId}-${stock.serverId}`}
                        id={stockIds[index]}
                        className="bg-muted/20 text-muted-foreground hover:bg-muted/20"
                      >
                        <TableCell />
                        <TableCell className="pl-8">
                          <span className="truncate">{stockPlace(stock, t("noAccount"))}</span>
                        </TableCell>
                        <TableCell className="text-right">
                          <Quantity value={stock.quantity} />
                        </TableCell>
                        <TableCell className="text-right">
                          {stock.averageCost ? <Money value={stock.averageCost} /> : "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          <Money value={stock.cost} />
                        </TableCell>
                      </TableRow>
                    ))}
                </Fragment>
              );
            })}
        </TableBody>
      </Table>
    </div>
  );
}

function InventoryEmpty({ failed, hasFilters, onNew, onClearFilters, onRetry }: InventoryTableProps) {
  const { t } = useTranslation("inventory");
  const { t: filters } = useTranslation("filters");

  if (failed) {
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

  if (hasFilters) {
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
      icon={<Boxes />}
      title={t("empty")}
      description={t("emptyHint")}
      action={<NewTransactionButton onClick={onNew} />}
    />
  );
}

function stockPlace(stock: InventoryStock, empty: string) {
  return [stock.account, stock.server].filter(Boolean).join(" · ") || empty;
}
