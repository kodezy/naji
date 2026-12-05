import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { DateRangePicker } from "@/components/filters/date-range-picker";
import { FilterBar } from "@/components/filters/filter-bar";
import { Input } from "@/components/ui/input";
import { useFilters } from "@/hooks/use-filters";

const DEBOUNCE_MS = 300;

export function TransactionsToolbar() {
  const { search, setPeriod } = useFilters();

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <DateRangePicker from={search.from} to={search.to} clearable onChange={({ from, to }) => setPeriod(from, to)} />
        <SearchBox />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <FilterBar />
      </div>
    </div>
  );
}

function SearchBox() {
  const { search, setQuery } = useFilters();
  const [value, setValue] = useState(search.q ?? "");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    setValue(search.q ?? "");
  }, [search.q]);

  useEffect(() => () => clearTimeout(timer.current), []);

  function change(next: string) {
    setValue(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setQuery(next), DEBOUNCE_MS);
  }

  return (
    <div className="relative w-full md:w-64">
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        aria-label="Search transactions"
        placeholder="Search asset, customer, or note"
        className="pl-9 md:pl-8"
        value={value}
        onChange={(event) => change(event.target.value)}
      />
    </div>
  );
}
