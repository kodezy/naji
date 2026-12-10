import type { CustomerSummary } from "@naji/schemas";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Money } from "@/components/values/money";
import { Quantity } from "@/components/values/quantity";
import { TypeBadge } from "@/components/values/type-badge";
import { useTransactions } from "@/hooks/use-transactions";
import { useFormat } from "@/shared/i18n/use-format";

const PAGE_SIZE = 5;

type CustomerTransactionsProps = {
  customer: CustomerSummary;
  period: { from?: string; to?: string };
};

export function CustomerTransactions({ customer, period }: CustomerTransactionsProps) {
  const { dateTime } = useFormat();
  const [page, setPage] = useState(1);
  const transactions = useTransactions({ customerId: customer.id, ...period, page, pageSize: PAGE_SIZE });
  const data = transactions.data;
  const first = data && data.total > 0 ? (data.page - 1) * PAGE_SIZE + 1 : 0;
  const last = data ? Math.min(data.page * PAGE_SIZE, data.total) : 0;
  const link = (expanded?: string) => ({ customerId: customer.id, ...period, ...(expanded ? { expanded } : {}) });

  return (
    <div className="flex flex-col gap-3 px-3 py-3 md:pl-12">
      <dl className="grid grid-cols-2 gap-2 md:hidden">
        <Metric label="Bought">
          <Money value={customer.totalBought} />
        </Metric>
        <Metric label="Sold">
          <Money value={customer.totalSold} />
        </Metric>
        <Metric label="Transactions">
          <Quantity value={customer.transactions} />
        </Metric>
        <Metric label="Last transaction">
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
        <p className="text-sm text-muted-foreground">No transactions with this customer in this period.</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {data.items.map((item) => (
            <li key={item.id}>
              <Link
                to="/transactions"
                search={link(item.id)}
                className="flex items-center gap-2 px-3 py-1.5 text-table hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none"
              >
                <span className="tabular w-36 shrink-0 text-muted-foreground">{dateTime(item.occurredOn)}</span>
                <TypeBadge type={item.type} />
                <span className="min-w-0 flex-1 truncate">{item.asset.name}</span>
                <Money value={item.total} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center justify-between gap-2">
        <Link
          to="/transactions"
          search={link()}
          className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          View all
        </Link>
        {data && data.total > PAGE_SIZE && (
          <div className="flex items-center gap-2">
            <p className="tabular text-sm text-muted-foreground">
              {first}–{last} of {data.total}
            </p>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={`Previous transactions of ${customer.name}`}
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label={`Next transactions of ${customer.name}`}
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
