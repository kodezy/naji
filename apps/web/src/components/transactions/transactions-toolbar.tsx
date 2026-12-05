import { DateRangePicker } from "@/components/filters/date-range-picker";
import { FilterBar } from "@/components/filters/filter-bar";
import { SearchBox } from "@/components/filters/search-box";
import { useFilters } from "@/hooks/use-filters";

export function TransactionsToolbar() {
  const { search, setPeriod } = useFilters();

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <DateRangePicker from={search.from} to={search.to} clearable onChange={({ from, to }) => setPeriod(from, to)} />
        <SearchBox label="Search transactions" placeholder="Search asset, customer, or note" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <FilterBar />
      </div>
    </div>
  );
}
