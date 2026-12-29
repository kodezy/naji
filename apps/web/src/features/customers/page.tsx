import { type CustomerSummary, MAX_BULK_IDS } from "@naji/schemas";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { DateRangePicker } from "@/components/filters/date-range-picker";
import { SearchBox } from "@/components/filters/search-box";
import { PageHeader } from "@/components/layout/page-header";
import { CreateButton } from "@/components/ui/create-button";
import { SelectionBar } from "@/components/ui/selection-bar";
import { useCustomerSummaries } from "@/features/customers/api/use-customer-summaries";
import { BulkDeleteCustomersDialog } from "@/features/customers/components/bulk-delete-customers-dialog";
import { CustomerForm } from "@/features/customers/components/customer-form";
import { CustomersSummary } from "@/features/customers/components/customers-summary";
import { CustomersTable } from "@/features/customers/components/customers-table";
import { DeleteCustomerDialog } from "@/features/customers/components/delete-customer-dialog";
import { CUSTOMER_SORT_ORDERS, DEFAULT_CUSTOMER_SORT } from "@/features/customers/utils/customer-sort";
import { useFilters } from "@/hooks/use-filters";
import { useRowSelection } from "@/hooks/use-row-selection";
import { useTableSort } from "@/hooks/use-table-sort";
import { notifyError } from "@/shared/feedback/notify";

type Editing = { customer?: CustomerSummary } | undefined;

export function CustomersPage() {
  const { t } = useTranslation("layout");
  const { t: copy } = useTranslation("customers");
  const { search, setPeriod, reset } = useFilters();
  const customers = useCustomerSummaries(search);
  const { sort, toggle } = useTableSort(CUSTOMER_SORT_ORDERS, DEFAULT_CUSTOMER_SORT);
  const [editing, setEditing] = useState<Editing>();
  const [deleting, setDeleting] = useState<CustomerSummary>();
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const selection = useRowSelection(
    customers.data?.map(({ id }) => id) ?? [],
    JSON.stringify({ ...search, expanded: undefined }),
  );
  const hasFilters = search.q !== undefined || search.from !== undefined || search.to !== undefined;

  function openBulkDelete() {
    if (selection.selected.length > MAX_BULK_IDS) {
      notifyError(copy("bulkSelectionLimit", { limit: MAX_BULK_IDS }));
      return;
    }

    setBulkDeleting(true);
  }

  return (
    <>
      <PageHeader
        title={t("nav.customers")}
        action={<CreateButton label={copy("new")} compact onClick={() => setEditing({})} />}
      />
      <div className="flex flex-col gap-3 p-4 md:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <SearchBox label={copy("search")} placeholder={copy("searchPlaceholder")} />
          <DateRangePicker
            from={search.from}
            to={search.to}
            clearable
            onChange={({ from, to }) => setPeriod(from, to)}
          />
        </div>
        <CustomersSummary search={search} customers={customers.data} />
        <CustomersTable
          selectionBar={
            selection.selected.length > 0 && (
              <SelectionBar
                count={selection.selected.length}
                kind="customer"
                onDelete={openBulkDelete}
                onClear={selection.clear}
              />
            )
          }
          data={customers.data}
          loading={customers.isPending}
          refreshing={customers.isPlaceholderData}
          failed={customers.isError && !customers.data}
          hasFilters={hasFilters}
          selection={selection}
          sort={sort}
          onSort={toggle}
          onEdit={(customer) => setEditing({ customer })}
          onDelete={setDeleting}
          onNew={() => setEditing({})}
          onClearFilters={reset}
          onRetry={() => customers.refetch()}
        />
      </div>
      <CustomerForm
        customer={editing?.customer}
        open={editing !== undefined}
        onOpenChange={(open) => !open && setEditing(undefined)}
      />
      <BulkDeleteCustomersDialog
        customers={(customers.data ?? []).filter(({ id }) => selection.isSelected(id))}
        open={bulkDeleting}
        onClose={() => setBulkDeleting(false)}
        onDeleted={selection.clear}
      />
      {deleting && <DeleteCustomerDialog customer={deleting} onClose={() => setDeleting(undefined)} />}
    </>
  );
}
