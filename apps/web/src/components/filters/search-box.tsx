import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Input } from "@/components/ui/input";
import { useFilters } from "@/hooks/use-filters";

const DEBOUNCE_MS = 300;

type SearchBoxProps = { label: string; placeholder: string };

export function SearchBox({ label, placeholder }: SearchBoxProps) {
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
        aria-label={label}
        placeholder={placeholder}
        className="pl-9 md:pl-8"
        value={value}
        onChange={(event) => change(event.target.value)}
      />
    </div>
  );
}
