import type { CustomerSummary } from "@naji/schemas";
import { Plus } from "lucide-react";
import { useState } from "react";

import { CustomerForm } from "@/components/customers/customer-form";
import { CustomerSheet } from "@/components/customers/customer-sheet";
import { CustomersTable } from "@/components/customers/customers-table";
import { DateRangePicker } from "@/components/filters/date-range-picker";
import { SearchBox } from "@/components/filters/search-box";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { useCustomerSummaries } from "@/hooks/use-customers";
import { useFilters } from "@/hooks/use-filters";

type Editing = { customer?: CustomerSummary } | undefined;

export function CustomersPage() {
  const { search, setPeriod, reset } = useFilters();
  const customers = useCustomerSummaries(search);
  const [openId, setOpenId] = useState<string>();
  const [editing, setEditing] = useState<Editing>();
  const hasFilters = search.q !== undefined || search.from !== undefined || search.to !== undefined;

  return (
    <>
      <PageHeader
        title="Customers"
        action={
          <Button onClick={() => setEditing({})}>
            <Plus />
            New customer
          </Button>
        }
      />
      <div className="flex flex-col gap-3 p-4 md:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <DateRangePicker
            from={search.from}
            to={search.to}
            clearable
            onChange={({ from, to }) => setPeriod(from, to)}
          />
          <SearchBox label="Search customers" placeholder="Search by name or phone" />
        </div>
        <CustomersTable
          data={customers.data}
          loading={customers.isPending}
          failed={customers.isError}
          hasFilters={hasFilters}
          onOpen={(customer) => setOpenId(customer.id)}
          onNew={() => setEditing({})}
          onClearFilters={reset}
          onRetry={() => customers.refetch()}
        />
      </div>
      <CustomerSheet
        customerId={openId}
        onClose={() => setOpenId(undefined)}
        onEdit={(customer) => setEditing({ customer })}
      />
      <CustomerForm
        customer={editing?.customer}
        open={editing !== undefined}
        onOpenChange={(open) => !open && setEditing(undefined)}
      />
    </>
  );
}
