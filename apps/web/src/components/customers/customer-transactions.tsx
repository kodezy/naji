import type { CustomerSummary } from "@naji/schemas";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { recordDisplay } from "@/components/transactions/record-display";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Money } from "@/components/values/money";
import { Quantity } from "@/components/values/quantity";
import { TypeBadge } from "@/components/values/type-badge";
import { useGames } from "@/hooks/use-catalog";
import { useTransactions } from "@/hooks/use-transactions";
import { useFormat } from "@/shared/i18n/use-format";

const PAGE_SIZE = 5;

type CustomerTransactionsProps = {
  customer: CustomerSummary;
  period: { from?: string; to?: string };
};

export function CustomerTransactions({ customer, period }: CustomerTransactionsProps) {
  const { t } = useTranslation("customers");
  const { t: status } = useTranslation("transactions");
  const { dateTime } = useFormat();
  const [page, setPage] = useState(1);
  const transactions = useTransactions({ customerId: customer.id, ...period, page, pageSize: PAGE_SIZE });
  const data = transactions.data;
  const games = useGames();
  const gameNames = new Map(games.data?.map(({ id, name }) => [id, name]));
  const first = data && data.total > 0 ? (data.page - 1) * PAGE_SIZE + 1 : 0;
  const last = data ? Math.min(data.page * PAGE_SIZE, data.total) : 0;
  const historySearch = { customerId: customer.id, ...period };

  return (
    <div className="flex flex-col gap-3 px-3 py-3 md:pl-12">
      <dl className="grid grid-cols-2 gap-2 md:hidden">
        <Metric label={t("bought")}>
          <Money value={customer.totalBought} />
        </Metric>
        <Metric label={t("sold")}>
          <Money value={customer.totalSold} />
        </Metric>
        <Metric label={t("transactions")}>
          <Quantity value={customer.transactions} />
        </Metric>
        <Metric label={t("lastTransaction")}>
          {customer.lastTransactionOn ? dateTime(customer.lastTransactionOn) : "—"}
        </Metric>
      </dl>
      {transactions.isPending ? (
        <div className="flex flex-col gap-1" data-slot="customer-transactions-loading">
          {["a", "b", "c"].map((id) => (
            <Skeleton key={id} className="h-8 w-full" />
          ))}
        </div>
      ) : !data || data.items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("noneInPeriod")}</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {data.items.map((item) => (
            <li key={item.id}>
              <Link
                to="/transactions"
                search={{ ...historySearch, expanded: item.id, gameId: item.gameId }}
                disabled={transactions.isPlaceholderData}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 px-3 py-1.5 text-table hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none sm:flex"
              >
                <span className="flex min-w-0 flex-wrap items-center gap-2 sm:shrink-0">
                  <span className="tabular text-muted-foreground sm:w-36">{dateTime(item.occurredOn)}</span>
                  <TypeBadge type={item.recordKind === "SERVICE" ? "SERVICE" : item.type} />
                </span>
                <span className="col-start-1 row-start-2 flex min-w-0 flex-1 flex-col">
                  <span className="truncate">
                    {recordDisplay(item).name}
                    {item.recordKind === "SERVICE" && (
                      <span className="ml-2 text-xs text-muted-foreground">{status(`statuses.${item.status}`)}</span>
                    )}
                  </span>
                  {gameNames.has(item.gameId) && (
                    <span className="truncate text-xs text-muted-foreground">{gameNames.get(item.gameId)}</span>
                  )}
                </span>
                <span className="col-start-2 row-span-2 row-start-1 text-right">
                  {item.total === null ? (
                    <span className="text-muted-foreground">—</span>
                  ) : (
                    <Money value={item.total} />
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center justify-between gap-2">
        <Link
          to="/transactions"
          search={historySearch}
          className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          {t("viewAll")}
        </Link>
        {data && data.total > PAGE_SIZE && (
          <div className="flex items-center gap-2">
            <p className="tabular text-sm text-muted-foreground">{t("range", { first, last, total: data.total })}</p>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={t("previousOf", { name: customer.name })}
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={t("nextOf", { name: customer.name })}
              disabled={data.page * PAGE_SIZE >= data.total}
              onClick={() => setPage(page + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function Metric({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-lg border px-3 py-2">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium">{children}</dd>
    </div>
  );
}
