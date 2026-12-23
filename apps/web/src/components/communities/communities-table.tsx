import type { CommunitySummary } from "@naji/schemas";
import { Link } from "@tanstack/react-router";
import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { ExternalLink, Network, SearchX, TriangleAlert } from "lucide-react";
import { Fragment, type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";

import { CommunityIcon } from "@/components/communities/community-icon";
import type { CommunitySortKey } from "@/components/communities/community-sort";
import { EmptyFrame } from "@/components/layout/empty-frame";
import { Button } from "@/components/ui/button";
import { RowActions } from "@/components/ui/row-actions";
import { RowExpander } from "@/components/ui/row-expander";
import { Skeleton } from "@/components/ui/skeleton";
import { SortableHead } from "@/components/ui/sortable-head";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Money } from "@/components/values/money";
import { Quantity } from "@/components/values/quantity";
import { SignedAmount } from "@/components/values/signed-amount";
import { useIsMobile } from "@/hooks/use-mobile";
import type { SortState } from "@/hooks/use-table-sort";
import { cn } from "@/shared/cn";
import { useFormat } from "@/shared/i18n/use-format";

const COLUMNS = [
  { key: "toggle", labelKey: undefined, width: "w-9 md:w-10", align: "left", wide: false },
  { key: "name", labelKey: "community", width: "", align: "left", wide: false },
  { key: "members", labelKey: "members", width: "w-26", align: "right", wide: true },
  { key: "bought", labelKey: "bought", width: "w-28", align: "right", wide: true },
  { key: "sold", labelKey: "sold", width: "w-28", align: "right", wide: true },
  { key: "transactions", labelKey: "transactions", width: "w-32", align: "right", wide: true },
  { key: "profit", labelKey: "realizedProfit", width: "w-32 md:w-36", align: "right", wide: false },
  { key: "lastTransaction", labelKey: "lastTransaction", width: "w-42", align: "right", wide: true },
  { key: "actions", labelKey: "actions", width: "w-20", align: "left", wide: false },
] as const;

const WIDE_ONLY = "hidden md:table-cell";

const SKELETON_ROWS = ["a", "b", "c", "d", "e"];

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { text: sortFn_text, basic: sortFn_basic },
});

const column = createColumnHelper<typeof features, CommunitySummary>();

const tableColumns = column.columns([
  column.accessor((community) => community.name, { id: "name", sortFn: "text" }),
  column.accessor((community) => community.members.length, { id: "members", sortFn: "basic" }),
  column.accessor((community) => Number(community.totalBought), { id: "bought", sortFn: "basic" }),
  column.accessor((community) => Number(community.totalSold), { id: "sold", sortFn: "basic" }),
  column.accessor((community) => community.transactions, { id: "transactions", sortFn: "basic" }),
  column.accessor((community) => Number(community.realizedProfit), { id: "profit", sortFn: "basic" }),
  column.accessor((community) => community.lastTransactionOn ?? undefined, {
    id: "lastTransaction",
    sortFn: "basic",
    sortUndefined: "last",
  }),
]);

const NO_COMMUNITIES: CommunitySummary[] = [];

type CommunitiesTableProps = {
  data: CommunitySummary[] | undefined;
  loading: boolean;
  refreshing: boolean;
  failed: boolean;
  hasFilters: boolean;
  sort: SortState<CommunitySortKey> | undefined;
  onSort: (key: CommunitySortKey) => void;
  onEdit: (community: CommunitySummary) => void;
  onDelete: (community: CommunitySummary) => void;
  onNew: () => void;
  onClearFilters: () => void;
  onRetry: () => void;
};

export function CommunitiesTable(props: CommunitiesTableProps) {
  const { t } = useTranslation("communities");
  const { data, loading, refreshing, failed, hasFilters, sort } = props;
  const { dateTime } = useFormat();
  const [expanded, setExpanded] = useState<string>();
  const span = useIsMobile() ? COLUMNS.filter(({ wide }) => !wide).length : COLUMNS.length;
  const empty = !loading && (failed || data?.length === 0);
  const table = useTable({
    features,
    columns: tableColumns,
    data: data ?? NO_COMMUNITIES,
    getRowId: (community) => community.id,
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
      <Table className={cn("table-fixed", !empty && "min-w-88 md:min-w-[1024px]", refreshing && "opacity-60")}>
        <colgroup>
          {COLUMNS.map(({ key, width, wide }) => (
            <col key={key} className={cn(width, wide && "hidden md:table-column")} />
          ))}
        </colgroup>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {COLUMNS.map(({ key, labelKey, align, wide }) => {
              if (key === "toggle" || key === "actions") {
                return (
                  <TableHead key={key}>
                    {key === "actions" && <span className="sr-only">{t("actions")}</span>}
                  </TableHead>
                );
              }

              return (
                <SortableHead
                  key={key}
                  label={t(labelKey)}
                  align={align}
                  order={sort?.key === key ? sort.order : undefined}
                  onSort={() => props.onSort(key)}
                  className={wide ? WIDE_ONLY : undefined}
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
            table.getRowModel().rows.map(({ original: community }) => {
              const open = expanded === community.id;
              const detailId = `community-${community.id}-members`;

              return (
                <Fragment key={community.id}>
                  <TableRow className="cursor-pointer" onClick={() => setExpanded(open ? undefined : community.id)}>
                    <TableCell className="pr-0">
                      <RowExpander
                        open={open}
                        label={t("membersOf", { name: community.name })}
                        controls={detailId}
                        onToggle={() => setExpanded(open ? undefined : community.id)}
                      />
                    </TableCell>
                    <TableCell className="overflow-hidden">
                      <div className="flex min-w-0 items-center gap-2">
                        <CommunityIcon icon={community.icon} />
                        <span className="min-w-0 truncate font-medium">{community.name}</span>
                        {community.link && (
                          <a
                            href={community.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={t("openLink", { name: community.name })}
                            title={t("openLink", { name: community.name })}
                            className="inline-flex min-h-6 shrink-0 items-center rounded-sm py-1 text-muted-foreground outline-hidden hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring md:min-h-0 md:py-0"
                            onClick={(event) => event.stopPropagation()}
                          >
                            <ExternalLink className="size-3.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className={cn("text-right", WIDE_ONLY)}>
                      <Quantity value={community.members.length} />
                    </TableCell>
                    <TableCell className={cn("text-right", WIDE_ONLY)}>
                      <Money value={community.totalBought} />
                    </TableCell>
                    <TableCell className={cn("text-right", WIDE_ONLY)}>
                      <Money value={community.totalSold} />
                    </TableCell>
                    <TableCell className={cn("text-right", WIDE_ONLY)}>
                      <Quantity value={community.transactions} />
                    </TableCell>
                    <TableCell className="text-right">
                      <SignedAmount value={community.realizedProfit} />
                    </TableCell>
                    <TableCell className={cn("tabular text-right", WIDE_ONLY)}>
                      {community.lastTransactionOn ? (
                        dateTime(community.lastTransactionOn)
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <RowActions
                        name={community.name}
                        onEdit={() => props.onEdit(community)}
                        onDelete={() => props.onDelete(community)}
                      />
                    </TableCell>
                  </TableRow>
                  {open && (
                    <TableRow id={detailId} className="bg-muted/20 hover:bg-muted/20">
                      <TableCell colSpan={span} className="h-auto whitespace-normal p-0">
                        <CommunityDetails community={community} />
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

function CommunityDetails({ community }: { community: CommunitySummary }) {
  const { t } = useTranslation("communities");
  const { dateTime } = useFormat();

  return (
    <div className="flex flex-col gap-3 px-3 py-3 md:pl-12">
      <dl className="grid grid-cols-2 gap-2 md:hidden">
        <Metric label={t("bought")}>
          <Money value={community.totalBought} />
        </Metric>
        <Metric label={t("sold")}>
          <Money value={community.totalSold} />
        </Metric>
        <Metric label={t("transactions")}>
          <Quantity value={community.transactions} />
        </Metric>
        <Metric label={t("lastTransaction")}>
          {community.lastTransactionOn ? dateTime(community.lastTransactionOn) : "—"}
        </Metric>
      </dl>
      {community.note && <p className="text-muted-foreground">{community.note}</p>}
      {community.members.length === 0 ? (
        <p className="text-muted-foreground">{t("noMembers")}</p>
      ) : (
        <ul className="flex flex-wrap gap-x-4 gap-y-1" aria-label={t("members")}>
          {community.members.map(({ id, name }) => (
            <li key={id}>
              <Link
                to="/customers"
                search={{ q: name }}
                className="rounded-sm underline underline-offset-2 outline-hidden hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                {name}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">{t("hint")}</p>
    </div>
  );
}

function Metric({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-lg border px-3 py-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium">{children}</dd>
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
  const { t } = useTranslation("communities");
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
      icon={<Network />}
      title={t("empty")}
      description={t("emptyHint")}
      action={<Button onClick={onNew}>{t("new")}</Button>}
    />
  );
}
