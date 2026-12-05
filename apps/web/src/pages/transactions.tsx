import { DateRangePicker } from "@/components/filters/date-range-picker";
import { FilterBar } from "@/components/filters/filter-bar";
import { PageHeader } from "@/components/layout/page-header";
import { useFilters } from "@/hooks/use-filters";

export function TransactionsPage() {
  const { search, setPeriod } = useFilters();

  return (
    <>
      <PageHeader title="Transactions" />
      <div className="flex flex-col gap-3 p-4 md:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <DateRangePicker
            from={search.from}
            to={search.to}
            clearable
            onChange={({ from, to }) => setPeriod(from, to)}
          />
          <FilterBar />
        </div>
      </div>
    </>
  );
}
