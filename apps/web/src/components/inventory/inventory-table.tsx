import { type InventoryAsset, type InventoryStock, type SortOrder, STALLED_DAYS } from "@naji/schemas";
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
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { CategoryIcon } from "@/components/categories/category-icon";
import { fromCostUnits, toCostUnits } from "@/components/inventory/cost-units";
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
import { useLocale } from "@/shared/i18n/store";

const COLUMNS = [
  { key: "toggle", labelKey: undefined, width: "w-10", align: "left" },
  { key: "asset", labelKey: "asset", width: "", align: "left" },
  { key: "quantity", labelKey: "quantity", width: "w-28", align: "right" },
  { key: "averageCost", labelKey: "averageCost", width: "w-36", align: "right" },
  { key: "cost", labelKey: "cost", width: "w-36", align: "right" },
  { key: "idleDays", labelKey: "idleDays", width: "w-44", align: "right" },
] as const;

type InventorySortKey = "asset" | "quantity" | "averageCost" | "cost" | "idleDays";

export const INVENTORY_SORT_ORDERS: Record<InventorySortKey, SortOrder> = {
  asset: "asc",
  quantity: "desc",
  averageCost: "desc",
  cost: "desc",
  idleDays: "desc",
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
  column.accessor((asset) => Number(asset.averageCost), { id: "averageCost", sortFn: "basic" }),
  column.accessor((asset) => toCostUnits(asset.cost), { id: "cost", sortFn: "basic" }),
  column.accessor((asset) => asset.idleDays, { id: "idleDays", sortFn: "basic" }),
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
  showGameContext: boolean;
  clearFiltersLabel?: string;
  onNew: () => void;
  onClearFilters: () => void;
  onRetry: () => void;
};

export function InventoryTable(props: InventoryTableProps) {
  const { t } = useTranslation("inventory");
  const locale = useLocale();
  const { assets, loading, refreshing, failed, sort, showGameContext } = props;
  const [collapsedGames, setCollapsedGames] = useState<ReadonlySet<string>>(() => new Set());
  const table = useTable({
    features,
    columns: tableColumns,
    data: assets ?? NO_ASSETS,
    getRowId: (asset) => asset.assetId,
    getRowCanExpand: () => true,
    autoResetExpanded: false,
    state: { sorting: sort ? [{ id: sort.key, desc: sort.order === "desc" }] : [] },
  });
  const rows = table.getRowModel().rows;
  const groupsByGame = new Map<string, { gameId: string; game: string; rows: typeof rows; cost: bigint }>();

  for (const row of rows) {
    const { gameId, game, cost } = row.original;
    const group = groupsByGame.get(gameId) ?? { gameId, game, rows: [], cost: 0n };

    group.rows.push(row);
    group.cost += toCostUnits(cost);
    groupsByGame.set(gameId, group);
  }

  const groups = [...groupsByGame.values()].sort(
    (a, b) => a.game.localeCompare(b.game, locale) || a.gameId.localeCompare(b.gameId),
  );
  const grouped = showGameContext || groups.length > 1;
  const empty = !loading && (failed || assets?.length === 0);

  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table className={cn("table-fixed transition-opacity", !empty && "min-w-[820px]", refreshing && "opacity-60")}>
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
        {(loading || empty) && (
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
          </TableBody>
        )}
        {!loading &&
          !failed &&
          groups.map((group) => {
            const collapsible = groups.length > 1;
            const open = !collapsible || !collapsedGames.has(group.gameId);
            const toggle = collapsible
              ? () => {
                  setCollapsedGames((current) => {
                    const next = new Set(current);

                    if (next.has(group.gameId)) {
                      next.delete(group.gameId);
                    } else {
                      next.add(group.gameId);
                    }

                    return next;
                  });
                }
              : undefined;

            return (
              <TableBody key={group.gameId} aria-label={grouped ? group.game : undefined}>
                {grouped && (
                  <TableRow
                    className={cn("bg-muted/40 hover:bg-muted/40", collapsible && "cursor-pointer hover:bg-muted/60")}
                    onClick={toggle}
                  >
                    {toggle && (
                      <TableCell className="px-0 text-center">
                        <RowExpander
                          open={open}
                          label={group.game}
                          controls={group.rows.map((row) => `inventory-asset-${row.id}`).join(" ")}
                          onToggle={toggle}
                        />
                      </TableCell>
                    )}
                    <TableHead
                      scope="rowgroup"
                      colSpan={collapsible ? 1 : 2}
                      className={cn("truncate font-semibold text-foreground", !collapsible && "pl-4")}
                    >
                      {group.game}
                    </TableHead>
                    <TableCell />
                    <TableCell />
                    <TableCell className="text-right font-medium">
                      <span className="sr-only">{t("subtotal")}</span> <Money value={fromCostUnits(group.cost)} />
                    </TableCell>
                    <TableCell />
                  </TableRow>
                )}
                {open &&
                  group.rows.map((row) => (
                    <InventoryAssetRow
                      key={row.id}
                      asset={row.original}
                      indented={collapsible}
                      open={row.getIsExpanded()}
                      onToggle={() => row.toggleExpanded()}
                    />
                  ))}
              </TableBody>
            );
          })}
      </Table>
    </div>
  );
}

function InventoryAssetRow({
  asset,
  indented,
  open,
  onToggle,
}: {
  asset: InventoryAsset;
  indented: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  const { t } = useTranslation("inventory");
  const stockIds = asset.stocks.map((_, index) => `stock-${asset.assetId}-${index}`);

  return (
    <>
      <TableRow id={`inventory-asset-${asset.assetId}`} className="cursor-pointer" onClick={onToggle}>
        <TableCell className="px-0 text-center">
          <RowExpander
            open={open}
            label={t("stockOf", { name: asset.name })}
            controls={stockIds.join(" ")}
            onToggle={onToggle}
          />
        </TableCell>
        <TableCell className={cn(indented && "pl-4")}>
          <span className="flex min-w-0 items-center gap-2">
            <CategoryIcon icon={asset.categoryIcon} />
            <span className="truncate font-medium">{asset.name}</span>
          </span>
        </TableCell>
        <TableCell className="text-right">
          <Quantity value={asset.quantity} />
        </TableCell>
        <TableCell className="text-right">
          <Money value={asset.averageCost} />
        </TableCell>
        <TableCell className="text-right">
          <Money value={asset.cost} />
        </TableCell>
        <TableCell className={cn("tabular text-right", asset.idleDays > STALLED_DAYS && "text-loss")}>
          {t("days", { count: asset.idleDays })}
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
            <TableCell className={indented ? "pl-10" : "pl-8"}>
              <span className="block wrap-anywhere whitespace-normal md:truncate">
                {stockPlace(stock, t("noAccount"))}
              </span>
            </TableCell>
            <TableCell className="text-right">
              <Quantity value={stock.quantity} />
            </TableCell>
            <TableCell className="text-right">
              <Money value={stock.averageCost} />
            </TableCell>
            <TableCell className="text-right">
              <Money value={stock.cost} />
            </TableCell>
            <TableCell />
          </TableRow>
        ))}
    </>
  );
}

function InventoryEmpty({
  failed,
  hasFilters,
  clearFiltersLabel,
  onNew,
  onClearFilters,
  onRetry,
}: InventoryTableProps) {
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
            {clearFiltersLabel ?? filters("clearFilters")}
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
