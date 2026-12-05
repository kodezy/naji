import type { CustomerSummary, TransactionDto } from "@naji/schemas";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { describeCatalogError } from "@/components/catalog/catalog-error";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Money } from "@/components/values/money";
import { SignedAmount } from "@/components/values/signed-amount";
import { useDeleteCatalogItem } from "@/hooks/use-catalog-mutations";
import { useCustomerSummary } from "@/hooks/use-customers";
import { useTransactions } from "@/hooks/use-transactions";
import { formatDate } from "@/shared/format/date";

type CustomerSheetProps = {
  customerId: string | undefined;
  onClose: () => void;
  onEdit: (customer: CustomerSummary) => void;
};

export function CustomerSheet({ customerId, onClose, onEdit }: CustomerSheetProps) {
  const summary = useCustomerSummary(customerId);
  const recent = useTransactions({ customerId, pageSize: 10 }, customerId !== undefined);
  const remove = useDeleteCatalogItem("customers");
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const customer = summary.data;

  function change(open: boolean) {
    if (!open) {
      setError(undefined);
      onClose();
    }
  }

  async function confirmDelete() {
    setConfirming(false);

    if (!customerId) {
      return;
    }

    try {
      await remove.mutateAsync(customerId);
      toast.success("Customer deleted");
      onClose();
    } catch (failure) {
      setError(describeCatalogError(failure, "customer"));
    }
  }

  return (
    <>
      <Sheet open={customerId !== undefined} onOpenChange={change}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{customer?.name ?? "Customer"}</SheetTitle>
            <SheetDescription>{customer?.phone ?? "No phone"}</SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-4">
            {!customer ? (
              <Skeleton className="h-24 w-full" />
            ) : (
              <dl className="grid grid-cols-2 gap-3">
                <Metric label="Bought">
                  <Money value={customer.totalBought} />
                </Metric>
                <Metric label="Sold">
                  <Money value={customer.totalSold} />
                </Metric>
                <Metric label="Transactions">
                  <span className="tabular">{customer.transactions}</span>
                </Metric>
                <Metric label="Realized profit">
                  <SignedAmount value={customer.realizedProfit} />
                </Metric>
              </dl>
            )}
            <section className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium">Recent transactions</h3>
                <Link
                  to="/transactions"
                  search={{ customerId }}
                  className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
                  onClick={onClose}
                >
                  View all
                </Link>
              </div>
              <RecentList items={recent.data?.items} loading={recent.isPending} />
            </section>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
          <div className="flex justify-end gap-2 border-t px-5 py-3">
            <Button variant="outline" disabled={!customer} onClick={() => customer && onEdit(customer)}>
              Edit
            </Button>
            <Button variant="outline" disabled={!customer} onClick={() => setConfirming(true)}>
              Delete
            </Button>
          </div>
        </SheetContent>
      </Sheet>
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {customer?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              A customer with transactions cannot be deleted. Its transactions keep working without it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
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

function RecentList({ items, loading }: { items: TransactionDto[] | undefined; loading: boolean }) {
  if (loading) {
    return <Skeleton className="h-24 w-full" />;
  }

  if (!items || items.length === 0) {
    return <p className="text-sm text-muted-foreground">No transactions with this customer yet.</p>;
  }

  return (
    <ul className="divide-y rounded-lg border">
      {items.map((item) => (
        <li key={item.id} className="flex items-center gap-2 px-3 py-2 text-sm">
          <span className="tabular w-24 shrink-0 text-muted-foreground">{formatDate(item.occurredOn)}</span>
          <Badge>{item.type === "BUY" ? "Buy" : "Sell"}</Badge>
          <span className="flex-1 truncate">{item.asset.name}</span>
          <Money value={item.total} />
        </li>
      ))}
    </ul>
  );
}
